// Compile-only example for the pinned public declarations.
export {};
const hero = EntitySystem.GetLocalHero();
const health: number | undefined = hero?.GetHealth();
const enabled: MenuOption<boolean> = Menu.AddToggle(["Demo"], "Visible", true);
const visible: boolean = enabled.GetValue();
void health;
void visible;
