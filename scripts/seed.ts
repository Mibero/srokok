import { config } from "dotenv";
import { computeRequestFingerprint } from "../src/lib/transfer-integrity";
config({ path: ".env.local" });

import { db } from "../src/db";
import {
  fundInventoryItems,
  batches,
  charities,
  kitItems,
  kits,
  kitTemplateRequirements,
  kitTemplates,
  products,
  stores,
  transfers,
  users,
} from "../src/db/schema";

const DAY = 86400000;

type BatchStatus = "active" | "reserved" | "donated" | "disposed" | "quarantined";

function daysFromNow(days: number): Date {
  return new Date(Date.now() + days * DAY);
}

async function seed() {
  const databaseUrl = process.env.DATABASE_URL ?? "";
  const isLocal = /@localhost|127\.0\.0\.1/.test(databaseUrl);
  if (!isLocal && process.env.ALLOW_DESTRUCTIVE_SEED !== "1") {
    throw new Error(
      "Seed очищает таблицы. Разрешено только для локальной БД (localhost/127.0.0.1) или с ALLOW_DESTRUCTIVE_SEED=1."
    );
  }
  console.log("Очистка демо-данных...");
  await db.delete(kitItems);
  await db.delete(kits);
  await db.delete(kitTemplateRequirements);
  await db.delete(kitTemplates);
  await db.delete(fundInventoryItems);
  await db.delete(transfers);
  await db.delete(batches);
  await db.delete(products);
  await db.delete(charities);
  await db.delete(stores);
  await db.delete(users);

  console.log("Создание магазинов сети «Соточка»...");
  const [central, severny, ozerny] = await db
    .insert(stores)
    .values([
      {
        id: "7855027f-026d-4464-bb3e-bda87b0e1526",
        name: "Соточка · Центральный",
        address: "ул. Ленина, 12, Москва",
        timezone: "Europe/Moscow",
        categoryThresholds: {
          dairy: { attentionDays: 6, riskDays: 3, criticalDays: 1 },
          bakery: { attentionDays: 3, riskDays: 2, criticalDays: 1 },
          meat: { attentionDays: 8, riskDays: 4, criticalDays: 2 },
          produce: { attentionDays: 5, riskDays: 3, criticalDays: 1 },
          grocery: { attentionDays: 30, riskDays: 14, criticalDays: 5 },
        },
      },
      {
        id: "f57807c1-cb33-4b24-8e9c-ee7274e02088",
        name: "Соточка · Северный",
        address: "пр-т Мира, 48, Москва",
        timezone: "Europe/Moscow",
        categoryThresholds: {},
      },
      {
        id: "f8caf812-cb33-4448-936c-faaec74a2107",
        name: "Соточка · Озёрный",
        address: "ул. Озёрная, 7, Москва",
        timezone: "Europe/Moscow",
        categoryThresholds: {},
      },
    ])
    .returning();

  console.log("Создание товаров...");
  const productRows = [
    ["Молоко «Бурёнка» 1 л", "dairy", "4600000000001", "л", 89, "Хранить при +2…+6 °C", 10],
    ["Йогурт «Фруктовый» 130 г", "dairy", "4600000000002", "шт", 45, "Хранить при +2…+6 °C", 14],
    ["Сыр «Российский» 200 г", "dairy", "4600000000003", "шт", 199, "Хранить при +2…+6 °C", 30],
    ["Хлеб «Бородинский»", "bakery", "4600000000010", "шт", 55, "Хранить в сухом месте", 3],
    ["Батон «Нарезка»", "bakery", "4600000000011", "шт", 40, "Хранить в сухом месте", 4],
    ["Круассан «Масляный»", "bakery", "4600000000012", "шт", 70, "Хранить при +18…+25 °C", 2],
    ["Яблоки «Гренни Смит»", "produce", "4600000000020", "кг", 120, "Хранить при 0…+4 °C", 14],
    ["Бананы", "produce", "4600000000021", "кг", 110, "Хранить при +12…+15 °C", 7],
    ["Помидоры «Черри»", "produce", "4600000000022", "кг", 250, "Хранить при +8…+12 °C", 8],
    ["Филе куриное охлаждённое", "meat", "4600000000030", "кг", 380, "Хранить при 0…+2 °C", 7],
    ["Колбаса «Докторская»", "meat", "4600000000031", "кг", 290, "Хранить при 0…+6 °C", 15],
    ["Говядина «Стовп»", "meat", "4600000000032", "кг", 690, "Хранить при 0…+2 °C", 10],
    ["Гречка «Ядрица» 900 г", "grocery", "4600000000040", "шт", 99, "Хранить в сухом месте", 365],
    ["Макароны «Спагетти»", "grocery", "4600000000041", "шт", 75, "Хранить в сухом месте", 365],
    ["Оливковое масло 0,5 л", "grocery", "4600000000042", "шт", 550, "Хранить в тёмном месте", 540],
  ] as const;

  const createdProducts = await db
    .insert(products)
    .values(
      productRows.map(([name, category, barcode, unit, price, storage, shelf]) => ({
        name,
        category,
        barcode,
        unit,
        basePrice: String(price),
        storageConditions: storage,
        shelfLifeDays: shelf,
      }))
    )
    .returning();

  console.log("Создание организаций-получателей...");
  const [vyruchaem, dobryDvor] = await db
    .insert(charities)
    .values([
      {
        id: "7cbe53a4-8366-4489-92d7-f93feae6e268",
        name: "Благотворительный фонд «Выручаем»",
        address: "г. Москва, ул. Средняя Калитниковская, 28",
        contact: "help@vyruchaem.demo",
        acceptedCategories: ["dairy", "bakery", "produce", "meat", "grocery"],
      },
      {
        id: "f89a46ea-706c-49ce-becc-bfe6984ed6c5",
        name: "Фонд «Добрый двор»",
        address: "г. Москва, ул. Соседняя, 5",
        contact: "dvor@demo.org",
        acceptedCategories: ["bakery", "produce", "grocery"],
      },
      {
        id: "033d01f1-2e79-4e6d-8a15-4449407bbb15",
        name: "Фонд «Стол соседа»",
        address: "г. Москва, ул. Общественная, 9",
        contact: "stol@demo.org",
        acceptedCategories: ["dairy", "meat", "grocery"],
      },
    ])
    .returning();

  console.log("Создание пользователей...");
  await db.insert(users).values([
    { name: "Анна Менеджер", email: "manager@srokok.demo", role: "manager" },
    { name: "Игорь Аналитик", email: "analyst@srokok.demo", role: "analyst" },
    { name: "Мария из Фонда", email: "charity@srokok.demo", role: "charity" },
  ]);

  console.log("Создание партий...");
  const storeIds = [central.id, severny.id, ozerny.id];
  const batchPlan: Array<[number, number, number, number, BatchStatus]> = [
    [0, 9, 12, 89, "active"],
    [1, 2, 24, 45, "active"],
    [2, 22, 5, 199, "active"],
    [3, 3, 18, 55, "active"],
    [4, 2, 7, 40, "active"],
    [5, 4, 8, 70, "active"],
    [6, 12, 30, 120, "active"],
    [7, 2, 15, 110, "active"],
    [8, 4, 6, 250, "active"],
    [9, 3, 20, 380, "active"],
    [10, 2, 3, 290, "active"],
    [11, 5, 9, 690, "active"],
    [12, 40, 120, 99, "active"],
    [13, 25, 240, 75, "active"],
    [14, 6, 400, 550, "active"],
    [0, 4, 1, 89, "active"],
    [3, 6, 2, 55, "active"],
    [6, 7, 2, 120, "active"],
    [9, 4, 5, 380, "reserved"],
    [5, 5, 1, 70, "donated"],
    [2, 3, 2, 199, "quarantined"],
  ];

  const createdBatches = await db
    .insert(batches)
    .values(
      batchPlan.map(([productIndex, days, quantity, price, status], index) => ({
        storeId: storeIds[index % storeIds.length],
        productId: createdProducts[productIndex].id,
        quantity: String(quantity),
        expiresAt: daysFromNow(days),
        price: String(price),
        status,
      }))
    )
    .returning();

  console.log("Создание передач...");
  const [manager] = await db
    .select()
    .from(users)
    .where(eq(users.email, "manager@srokok.demo"));

  const partialSource = createdBatches[16];
  const completedSource = createdBatches[14];
  const disputedSource = createdBatches[17];

  await db.insert(transfers).values([
    {
      batchId: partialSource.id,
      charityId: vyruchaem.id,
      quantity: "1",
      status: "requested",
      idempotencyKey: "seed-transfer-partial",
      requestFingerprint: computeRequestFingerprint({
        charityId: vyruchaem.id,
        batchId: partialSource.id,
        quantity: 1,
      }),
    },
    {
      batchId: completedSource.id,
      charityId: dobryDvor.id,
      quantity: "3",
      status: "completed",
      idempotencyKey: "seed-transfer-completed",
      requestFingerprint: computeRequestFingerprint({
        charityId: dobryDvor.id,
        batchId: completedSource.id,
        quantity: 3,
      }),
      confirmedByUserId: manager.id,
    },
    {
      batchId: disputedSource.id,
      charityId: vyruchaem.id,
      quantity: "5",
      status: "disputed",
      idempotencyKey: "seed-transfer-disputed",
      requestFingerprint: computeRequestFingerprint({
        charityId: vyruchaem.id,
        batchId: disputedSource.id,
        quantity: 5,
      }),
    },
  ]);

  console.log("Создание демо-остатков склада фонда...");
  const fundInventoryPlan: Array<[string, string, number, number, number]> = [
    ["grains", "[демо] Гречка ядрица 900 г", 24, 30, 99],
    ["grains", "[демо] Рис длиннозёрный 800 г", 18, 30, 110],
    ["grains", "[демо] Овсяные хлопья 500 г", 15, 7, 65],
    ["grains", "[демо] Пшено 800 г", 10, 2, 55],
    ["pasta", "[демо] Макароны «Перья» 450 г", 30, 30, 60],
    ["pasta", "[демо] Вермишель 400 г", 20, 7, 55],
    ["pasta", "[демо] Макароны «Спагетти» 500 г", 12, 1, 70],
    ["canned", "[демо] Говядина тушёная 325 г", 20, 30, 180],
    ["canned", "[демо] Зелёный горошек 400 г", 16, 7, 85],
    ["canned", "[демо] Кукуруза сладкая 340 г", 14, 7, 90],
    ["canned", "[демо] Сайра натуральная 250 г", 12, 3, 130],
    ["canned", "[демо] Фасоль в томатном соусе 400 г", 10, 1, 75],
    ["tea", "[демо] Чёрный чай, 100 пакетиков", 8, 30, 150],
    ["tea", "[демо] Зелёный чай, 50 пакетиков", 6, 7, 120],
    ["sweets", "[демо] Печенье сахарное «К чаю» 300 г", 20, 0, 70],
    ["sweets", "[демо] Вафли «Сливочные» 250 г", 14, 1, 65],
    ["sweets", "[демо] Пастила яблочная 200 г", 12, 7, 90],
    ["oils_sauces", "[демо] Масло подсолнечное 1 л", 10, 30, 130],
    ["oils_sauces", "[демо] Томатная паста 200 г", 12, 2, 60],
    ["oils_sauces", "[демо] Кетчуп 350 г", 9, 0, 80],
    ["baby_food", "[демо] Пюре фруктовое «Яблоко» 90 г", 25, 3, 45],
    ["baby_food", "[демо] Каша детская молочная 200 г", 15, 7, 110],
    ["baby_food", "[демо] Сок детский «Яблоко-груша» 200 мл", 22, 1, 55],
    ["hygiene", "[демо] Мыло туалетное 90 г", 24, 30, 35],
    ["hygiene", "[демо] Шампунь 250 мл", 10, 30, 140],
    ["hygiene", "[демо] Зубная паста 75 мл", 12, 30, 90],
    ["hygiene", "[демо] Туалетная бумага, 8 рулонов", 14, 30, 95],
  ];

  await db.insert(fundInventoryItems).values(
    fundInventoryPlan.map(([category, productName, quantity, days, price]) => ({
      productName,
      category,
      quantity: String(quantity),
      unit: "шт",
      expirationDate: daysFromNow(days),
      estimatedPrice: String(price),
    }))
  );

  console.log("Создание демо-шаблонов наборов...");
  const createdTemplates = await db
    .insert(kitTemplates)
    .values([
      {
        name: "Один человек на 3 дня",
        description: "Демо-шаблон: базовый набор на 3 дня для одного благополучателя.",
        householdType: "single",
        excludedCategories: [],
      },
      {
        name: "Семья 2+1",
        description: "Демо-шаблон: набор на неделю для семьи из двух взрослых и ребёнка.",
        householdType: "family",
        excludedCategories: [],
      },
      {
        name: "Пожилой человек",
        description: "Демо-шаблон: набор для пожилого благополучателя, без детского питания.",
        householdType: "elderly",
        excludedCategories: ["baby_food"],
      },
      {
        name: "Без возможности готовить",
        description: "Демо-шаблон: продукты готовые к употреблению, без круп, макарон и соусов.",
        householdType: "no_cooking",
        excludedCategories: ["grains", "pasta", "oils_sauces"],
      },
      {
        name: "Детский набор",
        description: "Демо-шаблон: набор для семей с детьми, без чая и соусов.",
        householdType: "child",
        excludedCategories: ["tea", "oils_sauces"],
      },
    ])
    .returning();

  console.log("Создание требований демо-шаблонов...");
  const templateRequirements: Array<[number, string, number, boolean, number]> = [
    [0, "grains", 1, true, 3],
    [0, "pasta", 1, true, 2],
    [0, "canned", 2, true, 3],
    [0, "tea", 1, false, 1],
    [0, "sweets", 1, false, 1],
    [1, "grains", 2, true, 3],
    [1, "pasta", 2, true, 2],
    [1, "canned", 4, true, 3],
    [1, "oils_sauces", 1, true, 2],
    [1, "tea", 1, false, 1],
    [1, "sweets", 2, false, 1],
    [1, "hygiene", 1, false, 1],
    [2, "grains", 1, true, 3],
    [2, "canned", 2, true, 3],
    [2, "tea", 2, true, 2],
    [2, "oils_sauces", 1, false, 1],
    [2, "hygiene", 1, false, 1],
    [3, "canned", 3, true, 3],
    [3, "tea", 1, true, 2],
    [3, "sweets", 2, true, 1],
    [3, "hygiene", 1, false, 1],
    [4, "baby_food", 3, true, 3],
    [4, "canned", 1, true, 2],
    [4, "sweets", 1, false, 1],
    [4, "hygiene", 1, false, 2],
  ];

  await db.insert(kitTemplateRequirements).values(
    templateRequirements.map(([templateIndex, category, minQuantity, required, priority]) => ({
      templateId: createdTemplates[templateIndex].id,
      category,
      minQuantity: String(minQuantity),
      required,
      priority,
    }))
  );

  console.log("Готово. Магазины: «Соточка», получатели: «Выручаем» и другие, склад и шаблоны наборов — демо.");
}

import { eq } from "drizzle-orm";

seed()
  .catch(err => {
    console.error("Ошибка seed:", err);
    process.exit(1);
  })
  .finally(() => process.exit(0));
