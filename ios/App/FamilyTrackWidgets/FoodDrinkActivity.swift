import ActivityKit
import Foundation
import SwiftUI
import WidgetKit

@available(iOS 16.2, *)
struct FoodDrinkActivityAttributes: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        var startedAt: Double
        var dueAt: Double
    }
    var reminderId: String
    var childId: String
    var kind: String
    var profileName: String?
    var medicineLabel: String?
    var familyId: String?
}

@available(iOS 16.2, *)
struct FoodDrinkLiveActivity: Widget {
    private func label(_ kind: String) -> String { kind == "medication" ? "Medication due" : kind == "drink" ? "Next drink" : "Next food" }
    private func icon(_ kind: String) -> String { kind == "medication" ? "pills.fill" : kind == "drink" ? "drop.fill" : "fork.knife" }
    private func name(_ attributes: FoodDrinkActivityAttributes) -> String {
        let value = attributes.profileName?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        return value.isEmpty ? "FamilyTrack" : value
    }
    private func initials(_ attributes: FoodDrinkActivityAttributes) -> String {
        let parts = name(attributes).split(whereSeparator: { $0.isWhitespace || $0 == "-" })
        return parts.prefix(2).compactMap { part in part.first.map { String($0) } }.joined().uppercased()
    }
    private func tint(_ attributes: FoodDrinkActivityAttributes) -> Color {
        let palette: [Color] = [.cyan, .mint, .orange, .pink, .purple, .yellow]
        let index = attributes.childId.utf8.reduce(0) { ($0 * 31 + Int($1)) % palette.count }
        return palette[index]
    }
    private func destination(_ attributes: FoodDrinkActivityAttributes, action: String? = nil) -> URL? {
        guard let family = attributes.familyId, !family.isEmpty else { return nil }
        var url = URLComponents()
        url.scheme = "familytrack"; url.host = "widget"
        url.queryItems = [URLQueryItem(name: "child", value: "\(family):\(attributes.childId)"), URLQueryItem(name: "section", value: attributes.kind == "medication" ? "meds" : attributes.kind)]
        if let action = action {
            url.queryItems?.append(contentsOf: [URLQueryItem(name: "reminder", value: attributes.reminderId), URLQueryItem(name: "action", value: action)])
        }
        return url.url
    }
    @ViewBuilder private func actions(_ attributes: FoodDrinkActivityAttributes) -> some View {
        if let snooze = destination(attributes, action: "snooze"), let cancel = destination(attributes, action: "cancel") {
            HStack(spacing: 20) {
                Link("Snooze 15 min", destination: snooze)
                Link("Cancel reminder", destination: cancel)
            }.font(.caption.bold()).padding(.top, 6)
        }
    }
    private func timer(_ context: ActivityViewContext<FoodDrinkActivityAttributes>) -> some View {
        Group {
            if context.attributes.kind == "medication" { Text(context.isStale ? "Check app" : "Due") }
            else if context.isStale { Text("Due now") }
            else {
                Text(timerInterval: Date(timeIntervalSince1970: min(context.state.startedAt, context.state.dueAt))...Date(timeIntervalSince1970: context.state.dueAt), countsDown: true, showsHours: false)
                    .monospacedDigit()
            }
        }
    }
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: FoodDrinkActivityAttributes.self) { context in
            VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 16) {
                Image(systemName: icon(context.attributes.kind)).font(.title2)
                VStack(alignment: .leading, spacing: 4) {
                    Text(name(context.attributes)).font(.headline).lineLimit(1)
                    Text(context.attributes.medicineLabel ?? label(context.attributes.kind)).font(.caption).lineLimit(2)
                    if context.attributes.kind == "medication" { Text("Open app to check dose status").font(.caption2) }
                }
                Spacer()
                timer(context).font(.title2.bold()).multilineTextAlignment(.trailing).frame(width: 100)
            }
            actions(context.attributes)
            }
            .padding(18)
            .activityBackgroundTint(Color(red: 0.93, green: 0.96, blue: 1))
            .activitySystemActionForegroundColor(.indigo)
            .widgetURL(destination(context.attributes))
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    VStack(alignment: .leading, spacing: 3) {
                        Text(name(context.attributes)).font(.headline).lineLimit(1)
                        Label(label(context.attributes.kind), systemImage: icon(context.attributes.kind)).font(.caption)
                    }
                }
                DynamicIslandExpandedRegion(.trailing) {
                    timer(context).font(.title2.bold()).frame(width: 100)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(spacing: 3) {
                        if let medicine = context.attributes.medicineLabel { Text(medicine).font(.headline).lineLimit(2) }
                        if context.attributes.kind == "medication" {
                            HStack { Text("Scheduled"); Text(Date(timeIntervalSince1970: context.state.dueAt), style: .time) }.font(.caption)
                        }
                        Text(context.attributes.kind == "medication" ? "Open FamilyTrack to check the current dose status" : "FamilyTrack reminder").font(.caption)
                        actions(context.attributes)
                    }
                }
            } compactLeading: {
                HStack(spacing: 3) {
                    Image(systemName: icon(context.attributes.kind))
                    Text(initials(context.attributes)).font(.caption2.bold()).lineLimit(1)
                }.foregroundStyle(tint(context.attributes))
            } compactTrailing: {
                timer(context).font(.caption.bold()).frame(width: 50)
            } minimal: {
                VStack(spacing: 0) {
                    Image(systemName: icon(context.attributes.kind)).font(.system(size: 8))
                    Text(initials(context.attributes)).font(.system(size: 8, weight: .bold)).lineLimit(1)
                }.foregroundStyle(tint(context.attributes))
            }
            .keylineTint(tint(context.attributes))
            .widgetURL(destination(context.attributes))
        }
    }
}
