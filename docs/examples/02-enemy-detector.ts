/**
 * Enemy Detector
 * Показывает алерт и список врагов в радиусе
 */

let EnemyDetector: ScriptDescription = {};

// Настройки (можно вынести в Menu)
const DETECTION_RADIUS = 1200;  // Радиус детекции
const ALERT_COLOR: Color = [255, 50, 50, 255];  // Красный для алерта
const SAFE_COLOR: Color = [50, 255, 50, 255];   // Зеленый для "безопасно"

EnemyDetector.OnScriptLoad = () => {
    console.log("[enemy-detector] Script loaded");
};

EnemyDetector.OnDraw = () => {
    if (!Engine.IsInGame()) return;

    // Получаем локального героя
    const localHero = EntitySystem.GetLocalHero();
    if (!localHero || !localHero.IsAlive()) return;

    // Находим врагов в радиусе
    const enemies = localHero.GetHeroesInRadius(DETECTION_RADIUS, Enum.TeamType.Enemy);

    // Фильтруем только живых и видимых
    const visibleEnemies = enemies.filter(enemy =>
        enemy.IsAlive() && !enemy.IsDormant()
    );

    // Рисуем статус в углу экрана
    const statusY = 100;

    if (visibleEnemies.length > 0) {
        // ОПАСНОСТЬ - враги рядом
        Renderer.DrawText(
            [10, statusY],
            `⚠ WARNING: ${visibleEnemies.length} enemies nearby!`,
            ALERT_COLOR
        );

        // Список врагов
        let offsetY = statusY + 25;
        for (const enemy of visibleEnemies) {
            const heroName = enemy.GetUnitName().replace("npc_dota_hero_", "");
            const distance = Math.floor(localHero.GetDistance2DToEntity(enemy));
            const hp = Math.floor((enemy.GetHealth() / enemy.GetMaxHealth()) * 100);

            const info = `  - ${heroName}: ${distance}u away, ${hp}% HP`;
            Renderer.DrawText([10, offsetY], info, [255, 200, 200, 255]);
            offsetY += 20;
        }

        // Рисуем круг радиуса детекции
        Renderer.DrawCircle(
            localHero.GetAbsOrigin(),
            DETECTION_RADIUS,
            [255, 0, 0, 100]
        );
    } else {
        // БЕЗОПАСНО
        Renderer.DrawText(
            [10, statusY],
            `✓ Safe - no enemies in ${DETECTION_RADIUS}u`,
            SAFE_COLOR
        );
    }
};

RegisterScript(EnemyDetector, "Enemy Detector");
