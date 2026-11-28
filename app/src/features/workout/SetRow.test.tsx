import Ionicons from "@expo/vector-icons/Ionicons";
import { fireEvent, screen } from "@testing-library/react-native";
import type { ViewStyle } from "react-native";

import type { SetEntry } from "../../domain/types";
import { colors, control, minTouch, space } from "../../ui";
import { renderThemed } from "../../ui/test-utils";
import { SetRow } from "./SetRow";

const planned: SetEntry["planned"] = {
  reps: 12,
  minReps: 0,
  weight: { value: 140, unit: "kg" },
  rpe: 8,
  rest: 90,
  work: 0,
  amrap: false,
  ask: false,
  auto: true,
  countUp: false,
  warmup: false,
  label: "",
  logRpe: false,
};
const set = (p: Partial<SetEntry["planned"]> = {}, s: Partial<SetEntry> = {}): SetEntry => ({
  planned: { ...planned, ...p },
  completed: false,
  reps: 0,
  weight: planned.weight,
  rpe: 0,
  ...s,
});
const noop = () => {};
const row = (s: SetEntry, unilateral = false, props: Partial<Parameters<typeof SetRow>[0]> = {}) =>
  renderThemed(
    <SetRow
      set={s}
      number={1}
      unit="kg"
      unilateral={unilateral}
      active={false}
      running={false}
      editing={false}
      onDone={noop}
      onEdit={noop}
      onRemove={noop}
      onChange={noop}
      testID="set-0-0"
      {...props}
    />,
  );

const glyph = (name: keyof typeof Ionicons.glyphMap) =>
  String.fromCodePoint(Number(Ionicons.glyphMap[name]));
const flat = (style: unknown): ViewStyle => Object.assign({}, ...[style].flat(Infinity));

describe("SetRow", () => {
  it.each([
    ["Warmup", { warmup: true }, colors.warmup],
    ["Work", {}, colors.accent],
    ["Backoff", { label: "Backoff" }, colors.backoff],
  ])("colours the %s group marker and label", async (label, plan, color) => {
    await row(set(plan));
    expect(screen.getByText(label)).toHaveStyle({ color });
    expect(flat(screen.getByTestId("set-0-0-group").props.style).backgroundColor).toBe(color);
  });

  it("always shows the planned rest, work, RPE, AMRAP and ask before anything is pressed", async () => {
    await row(set({ amrap: true, ask: true, work: 45 }));
    expect(screen.getByTestId("set-0-0-caption")).toHaveTextContent(
      "Work · for 0:45 · auto · rest 1:30 · RPE 8 · AMRAP · ask",
    );
    expect(screen.getByTestId("set-0-0-weight")).toHaveTextContent("?");
  });

  it("shows one number for a rep range and keeps the range in the caption", async () => {
    await row(set({ minReps: 12, reps: 15 }));
    expect(screen.getByTestId("set-0-0-reps")).toHaveTextContent(/^15$/);
    expect(screen.getByTestId("set-0-0-caption")).toHaveTextContent(/12-15 reps · aim 15/);
  });

  it("keeps an L/R row inside 390 px: the caption sits on its own line and nothing fixed exceeds the width", async () => {
    await row(set(), true);
    const line = screen.getByTestId("set-0-0-values");
    const fixed = [
      flat(screen.getByTestId("set-0-0-group").props.style).width as number,
      ...["repsLeft", "reps", "weight"].map(
        (id) => flat(screen.getByTestId(`set-0-0-${id}`).props.style).minWidth as number,
      ),
      2 * minTouch,
    ];
    expect(fixed).toEqual([3, control.sm, control.sm, control.sm, 2 * minTouch]);
    expect(fixed.reduce((a, b) => a + b) + 6 * space[2]).toBeLessThan(390 - 2 * space[4]);
    expect(line).not.toHaveTextContent(/rest/);
    expect(screen.getByTestId("set-0-0-repsLeft")).toHaveTextContent("L 12");
    expect(screen.getByTestId("set-0-0-reps")).toHaveTextContent("R 12");
  });

  it("dims a completed row and shows its check", async () => {
    await row(set({}, { completed: true, reps: 12 }));
    expect(screen.getByTestId("set-0-0-done")).toBeChecked();
    expect(flat(screen.getByTestId("set-0-0-body").props.style).opacity).toBeLessThan(1);
  });

  it.each([
    ["an outlined tick on a rep set", 0, "checkmark-circle-outline"],
    ["play on a timed set", 45, "play-circle"],
  ] as const)("offers %s", async (_, work, name) => {
    await row(set({ work }));
    expect(screen.getByTestId("set-0-0-done")).toHaveTextContent(glyph(name));
  });

  it("shows just the reps for a bodyweight set, with the AMRAP plus", async () => {
    await row(set({ amrap: true, weight: { value: 0, unit: "kg" } }));
    expect(screen.queryByTestId("set-0-0-weight")).toBeNull();
    expect(screen.getByTestId("set-0-0-values")).toHaveTextContent(/^12\+$/);
  });

  it("keeps reps and weight on a timed set that has them, with play to start it", async () => {
    await row(set({ work: 60, reps: 5, weight: { value: 80, unit: "kg" } }));
    expect(screen.getByTestId("set-0-0-reps")).toHaveTextContent(/^5$/);
    expect(screen.getByTestId("set-0-0-weight")).toHaveTextContent("80 kg");
    expect(screen.getByTestId("set-0-0-done")).toHaveTextContent(glyph("play-circle"));
    expect(screen.getByText(/for 1:00/)).toBeOnTheScreen();
  });

  it("shows a timed set by its time", async () => {
    await row(set({ work: 60, reps: 1, weight: { value: 0, unit: "kg" } }));
    expect(screen.getByTestId("set-0-0-reps")).toHaveTextContent(/^1:00$/);
    expect(screen.getByLabelText("Time 1:00")).toBeOnTheScreen();
  });

  it("shows the reps a hold was edited to count", async () => {
    await row(
      set({ work: 60, reps: 1 }, { edited: true, reps: 2, weight: { value: 10, unit: "kg" } }),
    );
    expect(screen.getByTestId("set-0-0-reps")).toHaveTextContent(/^2$/);
    expect(screen.getByLabelText("Reps 2")).toBeOnTheScreen();
  });

  it("edits a hold's time in seconds instead of its reps", async () => {
    const onChange = jest.fn();
    await row(set({ work: 60, reps: 1 }), false, { editing: true, onChange });
    expect(screen.queryByLabelText("Reps")).toBeNull();
    await fireEvent.press(screen.getByLabelText("Time plus"));
    expect(onChange).toHaveBeenLastCalledWith({ workTime: 65 });
    await fireEvent.changeText(screen.getByLabelText("Time (s)"), "45");
    expect(onChange).toHaveBeenLastCalledWith({ workTime: 45 });
  });

  const asked = "The plan asks you to set the weight. Change or confirm it, then tick the set.";
  it("says the plan asks for the weight and the RPE while the set is unedited", async () => {
    await row(set({ ask: true, logRpe: true }), false, { editing: true });
    expect(screen.getByText(asked)).toBeOnTheScreen();
    expect(screen.getByText("The plan asks for the RPE done, 1 to 10")).toBeOnTheScreen();
  });

  it("drops the asks once the set is edited", async () => {
    await row(set({ ask: true, logRpe: true }, { edited: true }), false, { editing: true });
    expect(screen.queryByText(asked)).toBeNull();
    expect(screen.getByText("Optional, 1 to 10")).toBeOnTheScreen();
  });

  it("shows the logged time of a done timed set", async () => {
    await row(set({ work: 60, reps: 1 }, { completed: true, reps: 1, workTime: 50 }));
    expect(screen.getByTestId("set-0-0-reps")).toHaveTextContent(/^0:50$/);
    expect(screen.getByTestId("set-0-0-weight")).toHaveTextContent("140 kg");
  });

  it("opens the editor from any bubble", async () => {
    const onEdit = jest.fn();
    await row(set(), false, { onEdit });
    await fireEvent.press(screen.getByTestId("set-0-0-weight"));
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it("presses play, stop and check with Space, which the web gives only to buttons", async () => {
    const onDone = jest.fn();
    await row(set(), false, { onDone });
    const preventDefault = jest.fn();
    await fireEvent(screen.getByTestId("set-0-0-done"), "keyDown", {
      nativeEvent: { key: " " },
      preventDefault,
    });
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(preventDefault).toHaveBeenCalled();
    await fireEvent(screen.getByTestId("set-0-0-done"), "keyDown", {
      nativeEvent: { key: "a" },
      preventDefault,
    });
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
