# Hero

По [закреплённому объявлению](https://github.com/melonity-public/template-custom-scripts/blob/b8a7fa99feb34d9ce219c888e9047fb08a5306d4/declarations/entity.d.ts#L529) класс `Hero` наследует `NPC`. Цепочку продолжат `ModelEntity`, `Entity` и `MemoryAccessor`. Вызовите `get_class_hierarchy` с `{"name":"Hero"}` для просмотра доступных членов.

Метод `GetHealth(): number` объявлен в [Entity](https://github.com/melonity-public/template-custom-scripts/blob/b8a7fa99feb34d9ce219c888e9047fb08a5306d4/declarations/entity.d.ts#L97). Результат `EntitySystem.GetLocalHero()` может быть `null`. См. [проверенный пример](../examples/verified.ts) и [инструкции по поиску сигнатур](verified.md).
