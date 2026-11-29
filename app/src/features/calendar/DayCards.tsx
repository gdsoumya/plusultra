import type { ReactNode } from "react";
import { View } from "react-native";

import type {
  Checkin,
  DayStatus,
  MealDay,
  MealLog,
  ResolvedDay,
  Unit,
  WorkoutRecord,
} from "../../domain/types";
import { setsSummary } from "../../domain/sets";
import { formatWeight } from "../../domain/units";
import { Badge, Button, Card, Chip, disabledOpacity, ListRow, space, Text } from "../../ui";
import { ExerciseRow } from "../exercises/ExerciseRow";
import { CardMenu, type MenuItem } from "./CardMenu";
import { kcal } from "./format";
import { markerColor } from "./MonthGrid";

// A row with the card's overflow menu beside it.
const MenuRow = ({
  title,
  menu,
  children,
}: {
  title: string;
  menu: MenuItem[];
  children: ReactNode;
}) => (
  <View style={{ flexDirection: "row", alignItems: "center" }}>
    <View style={{ flex: 1 }}>{children}</View>
    <CardMenu title={title} items={menu} />
  </View>
);

export function WorkoutCard({
  record,
  today,
  onPress,
  menu,
}: {
  record: WorkoutRecord;
  today: string;
  onPress: () => void;
  menu: MenuItem[];
}) {
  const sets = record.entries.flatMap((e) => e.sets);
  const done = sets.filter((s) => s.completed).length;
  const state = record.finalized
    ? "Done"
    : record.finishedAt
      ? "Finished"
      : record.date < today
        ? "Not finished"
        : "In progress";
  return (
    <Card>
      <MenuRow title="Workout" menu={menu}>
        <ListRow
          icon="barbell-outline"
          title={record.dayName || "Workout"}
          titleLines={2}
          subtitle={`${done} of ${sets.length} sets done · ${state}`}
          onPress={onPress}
        />
      </MenuRow>
    </Card>
  );
}

// missed: the plan was not done on its day; the plan reads as what was skipped, not as done.
export function PlanCard({
  plan,
  unit,
  missed,
}: {
  plan: ResolvedDay;
  unit: Unit;
  missed?: "skipped" | "rest";
}) {
  return (
    <Card>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space[2] }}>
        <Text variant="heading" style={{ flex: 1 }}>
          {plan.name}
        </Text>
        {missed && (
          <Badge
            label={missed === "rest" ? "Rest day" : "Skipped"}
            tone={markerColor[missed]}
            testID="plan-missed"
          />
        )}
      </View>
      {plan.desc ? <Text variant="caption">{plan.desc}</Text> : null}
      <View style={{ opacity: missed ? disabledOpacity : 1 }} testID="plan-exercises">
        {plan.exercises.map((e, i) => (
          <ExerciseRow
            key={`${e.name}-${i}`}
            exercise={{ slug: e.slug, name: e.name }}
            subtitle={setsSummary(e.sets, unit) + (e.unilateral ? " · per side" : "")}
          />
        ))}
      </View>
    </Card>
  );
}

export function AddWorkout({ onAdd }: { onAdd: () => void }) {
  return (
    <Card>
      <Button title="Add workout" variant="secondary" icon="add" onPress={onAdd} />
    </Card>
  );
}

const mealKcal = (meal: MealDay["meals"][number]) =>
  meal.items.reduce((t, i) => t + i.macros.kcal, 0);

export function MealsCard({
  log,
  plan,
  onPress,
  onAdd,
  menu = [],
}: {
  log?: MealLog;
  plan?: MealDay;
  onPress: () => void;
  // Set on a past or present date without a log; creates it.
  onAdd?: () => void;
  menu?: MenuItem[];
}) {
  if (log) {
    const target = log.target ? ` of ${Math.round(log.target.kcal)} kcal` : " kcal";
    return (
      <Card>
        <MenuRow title="Meals" menu={menu}>
          <ListRow
            icon="restaurant-outline"
            title="Meals"
            subtitle={`${Math.round(log.totals.kcal)}${target}`}
            onPress={onPress}
          />
        </MenuRow>
      </Card>
    );
  }
  // Nothing is logged yet: the plan shows read-only, but never on a date the user can still fill,
  // where only what they pick counts (P2-R35).
  if (onAdd) {
    return (
      <Card>
        <ListRow icon="restaurant-outline" title="Meals" subtitle="Nothing logged" />
        <Button title="Add meals" variant="secondary" icon="add" onPress={onAdd} />
      </Card>
    );
  }
  if (!plan) return null;
  return (
    <Card>
      <ListRow
        icon="restaurant-outline"
        title="Meals"
        subtitle={plan.target ? `Target ${kcal(plan.target.kcal)}` : plan.name}
        onPress={onPress}
      />
      {plan.meals.map((m) => (
        <ListRow key={m.name} title={m.name} value={kcal(mealKcal(m))} />
      ))}
      {!plan.meals.length && (
        <Text variant="caption" color="textMuted">
          No meals planned
        </Text>
      )}
    </Card>
  );
}

export function CheckinCard({ checkin, unit }: { checkin: Checkin; unit: Unit }) {
  return (
    <Card>
      <ListRow
        icon="scale-outline"
        title="Check-in"
        value={checkin.weight && formatWeight(checkin.weight, unit)}
      />
    </Card>
  );
}

const choices: { status: DayStatus; label: string }[] = [
  { status: "rest", label: "Rest" },
  { status: "skipped", label: "Skipped" },
];

export function StatusEditor({
  status,
  onChange,
}: {
  status?: DayStatus;
  onChange: (status: DayStatus) => void;
}) {
  return (
    <Card>
      <Text variant="label" color="textMuted">
        Mark this day as
      </Text>
      <View style={{ flexDirection: "row", gap: space[2] }}>
        {choices.map((c) => (
          <Chip
            key={c.status}
            label={c.label}
            selected={status === c.status}
            onPress={() => onChange(c.status)}
          />
        ))}
      </View>
    </Card>
  );
}
