/**
 * Last Hit Helper (Advanced)
 * Помогает добивать крипов, показывая когда их можно убить одним ударом
 */

let LastHitHelper: ScriptDescription = {};

// Настройки
const CREEP_SEARCH_RADIUS = 1500;
const SHOW_HP_BARS = true;
const PREDICT_PROJECTILE = true;  // Учитывать время полета снаряда

LastHitHelper.OnScriptLoad = () => {
    console.log("[lasthit-helper] Script loaded");
};

LastHitHelper.OnDraw = () => {
    if (!Engine.IsInGame()) return;

    const localHero = EntitySystem.GetLocalHero();
    if (!localHero || !localHero.IsAlive()) return;

    // Получаем базовый урон героя
    const minDamage = localHero.GetMinDamage();
    const maxDamage = localHero.GetMaxDamage();
    const avgDamage = (minDamage + maxDamage) / 2;

    // Вычисляем время атаки и снаряда
    const attackPoint = localHero.GetAttackAnimationPoint();
    const attackSpeed = 1 / localHero.GetAttacksPerSecond();
    const projectileSpeed = localHero.GetProjectileSpeed();

    // Получаем всех крипов в радиусе
    const creeps = EntitySystem.GetCreepsList().filter(creep => {
        if (!creep.IsAlive() || creep.IsDormant()) return false;
        const distance = localHero.GetDistance2DToEntity(creep);
        return distance <= CREEP_SEARCH_RADIUS;
    });

    for (const creep of creeps) {
        const creepHp = creep.GetHealth();
        const creepArmor = creep.GetPhysicalArmorValue();

        // Вычисляем реальный урон с учетом брони
        const damageMultiplier = 1 - ((0.06 * creepArmor) / (1 + 0.06 * Math.abs(creepArmor)));
        const actualDamage = avgDamage * damageMultiplier;

        // Предсказываем HP крипа через время полета снаряда
        let predictedHp = creepHp;
        if (PREDICT_PROJECTILE && projectileSpeed > 0) {
            const distance = localHero.GetDistance2DToEntity(creep);
            const projectileTime = distance / projectileSpeed;

            // Простое предсказание: считаем урон от других юнитов
            // (в реальности нужно учитывать всех атакующих)
            const hpRegenPerSec = creep.GetHealthRegeneration();
            predictedHp = creepHp + (hpRegenPerSec * projectileTime);
        }

        // Определяем можно ли добить
        const canLastHit = predictedHp <= actualDamage;
        const almostLastHit = predictedHp <= actualDamage * 1.3;  // В пределах 30%

        // Конвертируем в экранные координаты
        const [screenX, screenY, onScreen] = creep.WorldToScreen();
        if (!onScreen) continue;

        // Выбираем цвет в зависимости от состояния
        let color: Color;
        let marker: string;

        if (canLastHit) {
            color = [0, 255, 0, 255];      // Зеленый - можно добивать
            marker = "✓ LAST HIT";
        } else if (almostLastHit) {
            color = [255, 255, 0, 255];    // Желтый - почти
            marker = "⚠ Almost";
        } else {
            color = [150, 150, 150, 200];  // Серый - рано
            marker = "";
        }

        // Рисуем маркер
        if (canLastHit) {
            Renderer.DrawText([screenX, screenY - 40], marker, color, 14);

            // Дополнительно - круг вокруг крипа
            Renderer.DrawCircle(creep.GetAbsOrigin(), 100, [0, 255, 0, 150]);
        } else if (almostLastHit) {
            Renderer.DrawText([screenX, screenY - 40], marker, color, 12);
        }

        // Показываем HP бар если включено
        if (SHOW_HP_BARS) {
            const hpPercent = predictedHp / creep.GetMaxHealth();
            const damagePercent = actualDamage / creep.GetMaxHealth();

            // Рисуем HP и порог добивания
            const barWidth = 60;
            const barHeight = 4;
            const barX = screenX - barWidth / 2;
            const barY = screenY - 25;

            // Фон
            Renderer.DrawRect([barX, barY], [barWidth, barHeight], [0, 0, 0, 200]);

            // HP
            Renderer.DrawRect(
                [barX, barY],
                [barWidth * hpPercent, barHeight],
                color
            );

            // Линия порога добивания
            const thresholdX = barX + (barWidth * (actualDamage / creep.GetMaxHealth()));
            Renderer.DrawLine(
                [thresholdX, barY],
                [thresholdX, barY + barHeight],
                [255, 0, 0, 255],
                2
            );

            // Текст HP
            const hpText = `${Math.floor(predictedHp)}/${Math.floor(actualDamage)}`;
            Renderer.DrawText([screenX, barY - 15], hpText, [255, 255, 255, 200], 10);
        }
    }

    // Инфо панель
    Renderer.DrawText(
        [10, 200],
        `Last Hit Helper: ${creeps.length} creeps in range`,
        [200, 200, 200, 255]
    );
    Renderer.DrawText(
        [10, 220],
        `Your damage: ${minDamage}-${maxDamage} (avg ${Math.floor(avgDamage)})`,
        [200, 200, 200, 255]
    );
};

RegisterScript(LastHitHelper, "Last Hit Helper");
