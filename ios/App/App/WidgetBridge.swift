import Foundation
import Capacitor
import WidgetKit
import ActivityKit
import UIKit

@objc(WidgetBridgePlugin)
public class WidgetBridgePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "WidgetBridgePlugin"
    public let jsName = "WidgetBridge"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "write", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clear", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "connection", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "connect", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "consumeOpen", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "liveActivityStatus", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "syncFoodDrinkActivity", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "endLiveActivities", returnType: CAPPluginReturnPromise)
    ]
    private var activityTokenTask: Task<Void, Never>?
    private var activityObservationTask: Task<Void, Never>?
    override public func load() {
        if #available(iOS 16.2, *) {
            activityObservationTask = Task {
                for await activity in Activity<FoodDrinkActivityAttributes>.activityUpdates {
                    guard !Task.isCancelled else { return }
                    guard activity.activityState == .active || activity.activityState == .stale else { continue }
                    let duplicates = Activity<FoodDrinkActivityAttributes>.activities.filter { $0.attributes.reminderId == activity.attributes.reminderId && ($0.activityState == .active || $0.activityState == .stale) }.sorted { $0.id < $1.id }
                    for previous in duplicates.dropFirst() {
                        await previous.end(nil, dismissalPolicy: .immediate)
                    }
                }
            }
        }
        if #available(iOS 17.2, *) {
            activityTokenTask = Task { [weak self] in
                for await token in Activity<FoodDrinkActivityAttributes>.pushToStartTokenUpdates {
                    guard !Task.isCancelled else { return }
                    self?.notifyListeners("liveActivityTokenChanged", data: ["token": token.map { String(format: "%02x", $0) }.joined()])
                }
            }
        }
    }
    deinit { activityTokenTask?.cancel(); activityObservationTask?.cancel() }
    @objc func liveActivityStatus(_ call: CAPPluginCall) {
        if #available(iOS 17.2, *) {
            let token = Activity<FoodDrinkActivityAttributes>.pushToStartToken?.map { String(format: "%02x", $0) }.joined() ?? ""
            call.resolve(["enabled": ActivityAuthorizationInfo().areActivitiesEnabled, "token": token, "version": 2])
        } else { call.resolve(["enabled": false, "token": ""]) }
    }
    @objc func endLiveActivities(_ call: CAPPluginCall) {
        Task {
            if #available(iOS 16.2, *) {
                for activity in Activity<FoodDrinkActivityAttributes>.activities {
                    await activity.end(nil, dismissalPolicy: .immediate)
                }
            }
            call.resolve()
        }
    }
    @objc func syncFoodDrinkActivity(_ call: CAPPluginCall) {
        let familyId = call.getString("familyId")
        guard let childId = call.getString("childId"),
              let reminders = call.getArray("reminders", JSObject.self), reminders.count <= 8 else {
            call.reject("Invalid reminder state"); return
        }
        Task { @MainActor in
            if #available(iOS 16.2, *) {
                let now = Date().timeIntervalSince1970
                let valid = reminders.filter { item in
                    guard let dueAt = item["dueAt"] as? Double, let kind = item["kind"] as? String,
                          item["id"] as? String != nil else { return false }
                    return kind == "medication" ? dueAt <= now && now - dueAt <= 1200 : ["food", "drink"].contains(kind) && dueAt > now && dueAt - now <= 1800
                }
                let ids = Set(valid.compactMap { $0["id"] as? String })
                var retained = Set<String>()
                for activity in Activity<FoodDrinkActivityAttributes>.activities.sorted(by: { $0.id < $1.id }) where activity.attributes.childId == childId {
                    if !ids.contains(activity.attributes.reminderId) || !retained.insert(activity.attributes.reminderId).inserted {
                        await activity.end(nil, dismissalPolicy: .immediate)
                    }
                }
                // Foreground sync also repairs an unavailable or delayed push.
                if ActivityAuthorizationInfo().areActivitiesEnabled && UIApplication.shared.applicationState == .active {
                    for item in valid {
                        guard let id = item["id"] as? String, let kind = item["kind"] as? String, let dueAt = item["dueAt"] as? Double else { continue }
                        let profileName = String((item["profileName"] as? String ?? "").prefix(80))
                        let medicineLabel = (item["medicineLabel"] as? String).map { String($0.prefix(120)) }
                        var alreadyPresent = false
                        for existing in Activity<FoodDrinkActivityAttributes>.activities where existing.attributes.reminderId == id {
                            if existing.attributes.profileName == profileName && existing.attributes.medicineLabel == medicineLabel && existing.attributes.familyId == familyId { alreadyPresent = true }
                            else { await existing.end(nil, dismissalPolicy: .immediate) }
                        }
                        if alreadyPresent { continue }
                        let attributes = FoodDrinkActivityAttributes(reminderId: id, childId: childId, kind: kind, profileName: profileName, medicineLabel: medicineLabel, familyId: familyId)
                        let state = FoodDrinkActivityAttributes.ContentState(startedAt: dueAt - 1800, dueAt: dueAt)
                        let staleAt = kind == "medication" ? dueAt + 1200 : dueAt
                        _ = try? Activity.request(attributes: attributes, content: ActivityContent(state: state, staleDate: Date(timeIntervalSince1970: staleAt), relevanceScore: kind == "medication" ? 100 : 50), pushType: nil)
                    }
                }
            }
            call.resolve()
        }
    }
    private var file: URL? {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: "group.care.familytrack.app")?.appendingPathComponent("widgets.json")
    }
    @objc func write(_ call: CAPPluginCall) {
        guard let json = call.getString("json"), let data = json.data(using: .utf8), data.count < 200000, let file = file else {
            call.reject("Widget storage unavailable"); return
        }
        do {
            guard var incoming = try JSONSerialization.jsonObject(with: data) as? [String: Any],
                  let scope = incoming["scope"] as? String, !scope.isEmpty,
                  let profiles = incoming["children"] as? [[String: Any]] else {
                call.reject("Invalid widget snapshot"); return
            }
            // A relaunch rebuilds the JavaScript cache. Keep each other profile's
            // real snapshot instead of replacing it with an unsynced picker entry.
            // Only merge within the same signed-in account/family, and only retain
            // profiles still present in the incoming authorised catalogue.
            var saved: [String: [String: Any]] = [:]
            if let previousData = try? Data(contentsOf: file),
               let previous = (try? JSONSerialization.jsonObject(with: previousData)) as? [String: Any],
               previous["scope"] as? String == scope,
               let previousProfiles = previous["children"] as? [[String: Any]] {
                for profile in previousProfiles {
                    if let id = profile["id"] as? String { saved[id] = profile }
                }
            }
            incoming["children"] = profiles.map { profile -> [String: Any] in
                guard let id = profile["id"] as? String,
                      let updated = profile["updated"] as? Double, updated == 0,
                      var cached = saved[id] else { return profile }
                cached["name"] = profile["name"]
                return cached
            }
            let merged = try JSONSerialization.data(withJSONObject: incoming)
            guard merged.count < 200000 else { call.reject("Widget snapshot too large"); return }
            try WidgetBackground.save(merged, name: "widgets.json")
            WidgetCenter.shared.reloadAllTimelines()
            call.resolve()
        } catch { call.reject("Could not update widgets") }
    }
    @objc func consumeOpen(_ call: CAPPluginCall) {
        let value = UserDefaults.standard.string(forKey: "widgetOpen") ?? ""
        UserDefaults.standard.removeObject(forKey: "widgetOpen")
        call.resolve(["url": value])
    }
    @objc func clear(_ call: CAPPluginCall) {
        Task {
            if #available(iOS 16.2, *) {
                for activity in Activity<FoodDrinkActivityAttributes>.activities {
                    await activity.end(nil, dismissalPolicy: .immediate)
                }
            }
        }
        let previous = WidgetBackground.grant()
        if let access = WidgetBackground.url("widget-access.json") { try? FileManager.default.removeItem(at: access) }
        if let file = file { try? FileManager.default.removeItem(at: file) }
        WidgetBackground.removeOldCaches()
        if let previous = previous { WidgetBackground.revoke(previous) }
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }
    @objc func connection(_ call: CAPPluginCall) {
        let key = "widgetInstallation"
        let installation = UserDefaults.standard.string(forKey: key) ?? UUID().uuidString
        UserDefaults.standard.set(installation, forKey: key)
        let access = WidgetBackground.grant()
        call.resolve(["installationId": installation, "scope": access?.scope ?? "",
                      "expires": access.map { WidgetBackground.denied($0) ? 0 : $0.expires } ?? 0])
    }
    @objc func connect(_ call: CAPPluginCall) {
        guard let token = call.getString("token"), token.range(of: "^ftw_[A-Za-z0-9_-]{43}$", options: .regularExpression) != nil,
              let scope = call.getString("scope"), !scope.isEmpty, let expires = call.getDouble("expires"),
              expires > Date().timeIntervalSince1970 else { call.reject("Invalid widget access"); return }
        do {
            let access = WidgetGrant(token: token, scope: scope, expires: expires, generation: UUID().uuidString)
            try WidgetBackground.save(JSONEncoder().encode(access), name: "widget-access.json")
            WidgetBackground.removeOldCaches()
            Task {
                await WidgetFetcher.shared.refresh(force: true)
                WidgetCenter.shared.reloadAllTimelines()
            }
            WidgetCenter.shared.reloadAllTimelines(); call.resolve()
        } catch { call.reject("Could not connect widgets") }
    }
}

class FamilyTrackBridgeController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(WidgetBridgePlugin())
    }
}
