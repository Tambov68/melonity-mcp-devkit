/**
 * Simple Healthbar Display
 * Показывает HP всех героев над их головами
 */

let HealthbarScript: ScriptDescription = {};

HealthbarScript.OnScriptLoad = () => {
    console.log("[healthbar] Script loaded");
};

HealthbarScript.OnDraw = () => {
    // Проверка что мы в игре
    if (!Engine.IsInGame()) return;

    // Получаем всех героев
    const heroes = EntitySystem.GetHeroesList();

    for (const hero of heroes) {
        // Пропускаем dormant entities (не видимые)
        if (hero.IsDormant()) continue;

        // Конвертируем мировые координаты в экранные
        const [screenX, screenY, onScreen] = hero.WorldToScreen();
        if (!onScreen) continue;

        // Вычисляем процент HP
        const health = hero.GetHealth();
        const maxHealth = hero.GetMaxHealth();
        const hpPercent = health / maxHealth;

        // Выбираем цвет в зависимости от HP
        let color: Color;
        if (hpPercent > 0.7) {
            color = [0, 255, 0, 255];      // Зеленый (> 70%)
        } else if (hpPercent > 0.3) {
            color = [255, 255, 0, 255];    // Желтый (30-70%)
        } else {
            color = [255, 0, 0, 255];      // Красный (< 30%)
        }

        // Формируем текст
        const heroName = hero.GetUnitName().replace("npc_dota_hero_", "");
        const text = `${heroName}: ${health}/${maxHealth} (${Math.floor(hpPercent * 100)}%)`;

        // Рисуем текст над героем
        Renderer.DrawText([screenX, screenY - 50], text, color);

        // Дополнительно: показываем уровень
        const level = hero.GetCurrentLevel();
        Renderer.DrawText([screenX, screenY - 35], `Level ${level}`, [255, 255, 255, 200]);
    }
};

RegisterScript(HealthbarScript, "Simple Healthbar");
