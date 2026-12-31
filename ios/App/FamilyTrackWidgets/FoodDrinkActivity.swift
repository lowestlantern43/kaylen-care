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
}

@available(iOS 16.2, *)
struct FoodDrinkLiveActivity: Widget {
    private func label(_ kind: String) -> String { kind == "drink" ? "Next drink" : "Next food" }
    private func icon(_ kind: String) -> String { kind == "drink" ? "drop.fill" : "fork.knife" }
    private func timer(_ context: ActivityViewContext<FoodDrinkActivityAttributes>) -> some View {
        Group {
            if context.isStale { Text("Due now") }
            else {
                Text(timerInterval: Date(timeIntervalSince1970: min(context.state.startedAt, context.state.dueAt))...Date(timeIntervalSince1970: context.state.dueAt), countsDown: true, showsHours: false)
                    .monospacedDigit()
            }
        }
    }
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: FoodDrinkActivityAttributes.self) { context in
            HStack(spacing: 16) {
                Image(systemName: icon(context.attributes.kind)).font(.title2)
                VStack(alignment: .leading, spacing: 4) {
                    Text(label(context.attributes.kind)).font(.headline)
                    Text("FamilyTrack reminder").font(.caption)
                }
                Spacer()
                timer(context).font(.title2.bold()).multilineTextAlignment(.trailing).frame(width: 100)
            }
            .padding(18)
            .activityBackgroundTint(Color(red: 0.93, green: 0.96, blue: 1))
            .activitySystemActionForegroundColor(.indigo)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Label(label(context.attributes.kind), systemImage: icon(context.attributes.kind)).font(.headline)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    timer(context).font(.title2.bold()).frame(width: 100)
                }
                DynamicIslandExpandedRegion(.bottom) { Text("FamilyTrack").font(.caption) }
            } compactLeading: {
                Image(systemName: icon(context.attributes.kind)).foregroundStyle(.cyan)
            } compactTrailing: {
                timer(context).font(.caption.bold()).frame(width: 50)
            } minimal: {
                Image(systemName: icon(context.attributes.kind)).foregroundStyle(.cyan)
            }
            .keylineTint(.cyan)
        }
    }
}
