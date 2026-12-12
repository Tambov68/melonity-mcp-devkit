/**
 * Combo Executor (Advanced)
 * Автоматическое выполнение комбо способностей по нажатию hotkey
 *
 * Пример: Lina combo - Eul's -> Light Strike Array -> Dragon Slave -> Laguna Blade
 */

let ComboExecutor: ScriptDescription = {};

// Конфигурация комбо
interface ComboStep {
    type: "ability" | "item";
    name: string;              // Имя способности/итема
    delay: number;             // Задержка перед использованием (мс)
    needsTarget: boolean;      // Требует ли цель
}

// Пример комбо для Lina
const LINA_COMBO: ComboStep[] = [
    { type: "item", name: "item_cyclone", delay: 0, needsTarget: true },      // Eul's
    { type: "ability", name: "lina_light_strike_array", delay: 2500, needsTarget: false },  // LSA после Eul's
    { type: "ability", name: "lina_dragon_slave", delay: 100, needsTarget: false },         // Dragon Slave
    { type: "ability", name: "lina_laguna_blade", delay: 100, needsTarget: true }           // Laguna
];

// Состояние выполнения комбо
let isExecutingCombo = false;
let comboTarget: NPC | null = null;
let currentComboStep = 0;
let lastStepTime = 0;

// Hotkey для запуска комбо (можно вынести в Menu)
const COMBO_KEY = Enum.ButtonCode.KEY_T;

ComboExecutor.OnScriptLoad = () => {
    console.log("[combo-executor] Script loaded");
    console.log("[combo-executor] Press T to execute combo on cursor target");
};

ComboExecutor.OnUpdate = () => {
    if (!Engine.IsInGame()) return;

    const localHero = EntitySystem.GetLocalHero();
    if (!localHero || !localHero.IsAlive()) {
        stopCombo();
        return;
    }

    // Проверяем нажатие hotkey для старта комбо
    if (!isExecutingCombo && Input.IsKeyDown(COMBO_KEY)) {
        startCombo(localHero);
        return;
    }

    // Выполняем текущий шаг комбо
    if (isExecutingCombo) {
        executeComboStep(localHero);
    }
};

ComboExecutor.OnDraw = () => {
    if (!Engine.IsInGame()) return;

    const localHero = EntitySystem.GetLocalHero();
    if (!localHero) return;

    // Показываем статус комбо
    let statusY = 300;

    if (isExecutingCombo && comboTarget) {
        Renderer.DrawText(
            [10, statusY],
            `🎯 EXECUTING COMBO: Step ${currentComboStep + 1}/${LINA_COMBO.length}`,
            [255, 100, 100, 255]
        );
        statusY += 20;

        // Показываем текущий шаг
        const step = LINA_COMBO[currentComboStep];
        Renderer.DrawText(
            [10, statusY],
            `   Current: ${step.name}`,
            [255, 200, 100, 255]
        );
        statusY += 20;

        // Показываем цель
        const targetName = comboTarget.GetUnitName().replace("npc_dota_hero_", "");
        Renderer.DrawText(
            [10, statusY],
            `   Target: ${targetName} (${Math.floor(comboTarget.GetHealth())} HP)`,
            [200, 200, 255, 255]
        );

        // Круг вокруг цели
        if (!comboTarget.IsDormant()) {
            Renderer.DrawCircle(comboTarget.GetAbsOrigin(), 150, [255, 0, 0, 200]);
        }
    } else {
        Renderer.DrawText(
            [10, statusY],
            `Combo Ready - Press T on target`,
            [100, 255, 100, 255]
        );
    }

    // Показываем доступность способностей
    statusY += 25;
    Renderer.DrawText([10, statusY], `Combo abilities:`, [150, 150, 150, 255]);
    statusY += 20;

    for (const step of LINA_COMBO) {
        let status = "✓";
        let color: Color = [100, 255, 100, 255];

        if (step.type === "ability") {
            const ability = localHero.GetAbilityByName(step.name);
            if (ability) {
                const cd = ability.GetCooldown();
                const mana = ability.GetManaCost();
                const heroMana = localHero.GetMana();

                if (cd > 0) {
                    status = `CD ${cd.toFixed(1)}s`;
                    color = [255, 100, 100, 255];
                } else if (heroMana < mana) {
                    status = `No mana`;
                    color = [255, 200, 100, 255];
                }
            } else {
                status = "Not learned";
                color = [150, 150, 150, 255];
            }
        } else if (step.type === "item") {
            const item = localHero.GetItemByName(step.name);
            if (item) {
                const cd = item.GetCooldown();
                if (cd > 0) {
                    status = `CD ${cd.toFixed(1)}s`;
                    color = [255, 100, 100, 255];
                }
            } else {
                status = "No item";
                color = [150, 150, 150, 255];
            }
        }

        const displayName = step.name.replace("lina_", "").replace("item_", "");
        Renderer.DrawText(
            [10, statusY],
            `  ${displayName}: ${status}`,
            color,
            10
        );
        statusY += 18;
    }
};

function startCombo(hero: Hero) {
    // Получаем цель под курсором
    const cursorPos = Input.GetWorldCursorPos();
    const nearbyHeroes = EntitySystem.GetHeroesList().filter(h => {
        if (!h.IsAlive() || h.IsDormant()) return false;
        if (h.GetTeamNum() === hero.GetTeamNum()) return false;

        const distance = h.GetDistance(cursorPos);
        return distance <= 300;  // В радиусе 300 от курсора
    });

    if (nearbyHeroes.length === 0) {
        console.log("[combo-executor] No target found near cursor");
        return;
    }

    comboTarget = nearbyHeroes[0];
    isExecutingCombo = true;
    currentComboStep = 0;
    lastStepTime = Date.now();

    console.log("[combo-executor] Starting combo on", comboTarget.GetUnitName());
}

function executeComboStep(hero: Hero) {
    if (!comboTarget || !comboTarget.IsAlive() || currentComboStep >= LINA_COMBO.length) {
        stopCombo();
        return;
    }

    const step = LINA_COMBO[currentComboStep];
    const currentTime = Date.now();

    // Проверяем задержку
    if (currentTime - lastStepTime < step.delay) {
        return;
    }

    // Выполняем действие
    let executed = false;

    if (step.type === "ability") {
        const ability = hero.GetAbilityByName(step.name);
        if (ability && ability.CanCast()) {
            if (step.needsTarget) {
                ability.CastTarget(comboTarget);
            } else {
                // Для AOE способностей кастуем на позицию цели
                ability.CastPosition(comboTarget.GetAbsOrigin());
            }
            executed = true;
            console.log("[combo-executor] Cast ability:", step.name);
        }
    } else if (step.type === "item") {
        const item = hero.GetItemByName(step.name);
        if (item && item.CanCast()) {
            if (step.needsTarget) {
                item.CastTarget(comboTarget);
            } else {
                item.CastPosition(comboTarget.GetAbsOrigin());
            }
            executed = true;
            console.log("[combo-executor] Use item:", step.name);
        }
    }

    if (executed) {
        currentComboStep++;
        lastStepTime = currentTime;

        if (currentComboStep >= LINA_COMBO.length) {
            console.log("[combo-executor] Combo completed!");
            stopCombo();
        }
    } else {
        // Если не удалось выполнить - прерываем комбо
        console.log("[combo-executor] Failed to execute step, stopping combo");
        stopCombo();
    }
}

function stopCombo() {
    isExecutingCombo = false;
    comboTarget = null;
    currentComboStep = 0;
}

RegisterScript(ComboExecutor, "Combo Executor");
