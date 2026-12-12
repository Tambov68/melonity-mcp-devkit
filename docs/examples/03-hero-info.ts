/**
 * Local Hero Info Display
 * Показывает детальную информацию о своем герое
 */

let HeroInfoScript: ScriptDescription = {};

HeroInfoScript.OnScriptLoad = () => {
    console.log("[hero-info] Script loaded");
};

HeroInfoScript.OnDraw = () => {
    if (!Engine.IsInGame()) return;

    const localHero = EntitySystem.GetLocalHero();
    if (!localHero) return;

    // Позиция для вывода информации (правый верхний угол)
    const startX = Renderer.GetScreenSize()[0] - 300;
    let currentY = 50;
    const lineHeight = 20;

    // Функция для вывода строки
    const drawInfo = (label: string, value: string | number, color: Color = [255, 255, 255, 255]) => {
        Renderer.DrawText([startX, currentY], `${label}: ${value}`, color);
        currentY += lineHeight;
    };

    // Заголовок
    const heroName = localHero.GetUnitName().replace("npc_dota_hero_", "");
    drawInfo("Hero", heroName.toUpperCase(), [100, 200, 255, 255]);
    currentY += 5;

    // Основные характеристики
    const hp = localHero.GetHealth();
    const maxHp = localHero.GetMaxHealth();
    const hpPercent = Math.floor((hp / maxHp) * 100);
    drawInfo("Health", `${hp}/${maxHp} (${hpPercent}%)`,
        hpPercent > 50 ? [0, 255, 0, 255] : [255, 100, 100, 255]);

    const mana = Math.floor(localHero.GetMana());
    const maxMana = Math.floor(localHero.GetMaxMana());
    const manaPercent = Math.floor((mana / maxMana) * 100);
    drawInfo("Mana", `${mana}/${maxMana} (${manaPercent}%)`, [100, 150, 255, 255]);

    drawInfo("Level", localHero.GetCurrentLevel(), [255, 255, 100, 255]);
    drawInfo("XP", localHero.GetCurrentXP(), [200, 200, 255, 255]);

    currentY += 5;

    // Атрибуты
    drawInfo("STR", localHero.GetStrength(), [255, 100, 100, 255]);
    drawInfo("AGI", localHero.GetAgility(), [100, 255, 100, 255]);
    drawInfo("INT", localHero.GetIntellect(), [100, 150, 255, 255]);

    currentY += 5;

    // Боевые характеристики
    drawInfo("Attack Dmg", `${localHero.GetMinDamage()}-${localHero.GetMaxDamage()}`);
    drawInfo("Attack Range", localHero.GetAttackRange());
    drawInfo("Attack Speed", localHero.GetAttacksPerSecond().toFixed(2));
    drawInfo("Move Speed", localHero.GetMoveSpeed());

    currentY += 5;

    // Защита
    drawInfo("Armor", localHero.GetPhysicalArmorValue().toFixed(1));
    drawInfo("Magic Resist", `${(localHero.GetMagicalArmorValue() * 100).toFixed(0)}%`);

    currentY += 5;

    // Статус
    drawInfo("Status", "", [255, 255, 100, 255]);
    if (localHero.IsStunned()) {
        drawInfo("  ", "STUNNED", [255, 0, 0, 255]);
    }
    if (localHero.IsSilenced()) {
        drawInfo("  ", "SILENCED", [200, 0, 200, 255]);
    }
    if (localHero.IsMoving()) {
        drawInfo("  ", "Moving", [100, 255, 100, 255]);
    }
    if (localHero.IsAttacking()) {
        drawInfo("  ", "Attacking", [255, 200, 100, 255]);
    }
    if (localHero.IsChannellingAbility()) {
        drawInfo("  ", "Channeling", [100, 200, 255, 255]);
    }

    // Итемы
    currentY += 5;
    drawInfo("Items", "", [255, 255, 100, 255]);
    const items = localHero.GetItems();
    for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const itemName = item.GetName().replace("item_", "");
        const charges = item.GetCurrentCharges();
        const cd = item.GetCooldown();

        let itemInfo = `  [${i}] ${itemName}`;
        if (charges > 0) itemInfo += ` (${charges})`;
        if (cd > 0) itemInfo += ` [CD: ${cd.toFixed(1)}s]`;

        drawInfo("", itemInfo, cd > 0 ? [150, 150, 150, 255] : [200, 200, 200, 255]);
    }
};

RegisterScript(HeroInfoScript, "Hero Info Display");
