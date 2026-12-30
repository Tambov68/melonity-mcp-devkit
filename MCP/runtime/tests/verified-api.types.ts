// Compile only. These assertions must also catch regressions that widen a type to any.
export {};
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2)
  ? true : false;
type Expect<T extends true> = T;

RegisterScript({}, "DevKit type fixture");
// @ts-expect-error The global function requires the script name.
RegisterScript({});

const path = ["DevKit", "Types"];
const toggle = Menu.AddToggle(path, "Enabled", true);
const slider = Menu.AddSlider(path, "Size", 1, 10, 4, 1);
const combo = Menu.AddComboBox(path, "Theme", ["Default", "Light"], 0);
const multi = Menu.AddMultiSelect(path, "Columns", ["one", "two"], [true, false]);
const block = Menu.AddToggleBlock(path, ["A", "B"], false);
const hero = EntitySystem.GetByIndex<Hero>(0);

type Checks = [
  Expect<Equal<ReturnType<typeof EntitySystem.GetLocalHero>, Hero | null>>,
  Expect<Equal<typeof hero, Hero | null>>,
  Expect<Equal<ReturnType<typeof toggle.GetValue>, boolean>>,
  Expect<Equal<ReturnType<typeof slider.GetValue>, number>>,
  Expect<Equal<ReturnType<typeof combo.GetValue>, number>>,
  Expect<Equal<ReturnType<typeof multi.GetValue>, boolean[]>>,
  Expect<Equal<ReturnType<typeof block.GetValue>, boolean[]>>,
  Expect<Equal<ReturnType<typeof Renderer.GetScreenSize>, [number, number]>>
];

toggle.OnChange(({ index, newValue, oldValue }) => {
  type Values = [
    Expect<Equal<typeof index, MenuOption<boolean>>>,
    Expect<Equal<typeof newValue, boolean>>,
    Expect<Equal<typeof oldValue, boolean>>
  ];
  index.SetValue(oldValue);
}, true).SetOrdering(1);

// @ts-expect-error A lookup may miss.
const definiteHero: Hero = EntitySystem.GetLocalHero();
// @ts-expect-error A toggle cannot hold a number.
toggle.SetValue(1);
// @ts-expect-error A multi-select holds flags, not numeric indices.
multi.SetValue([0, 1]);
// @ts-expect-error An option's value and the callback event are different types.
toggle.OnChange((enabled: boolean) => enabled);
