import { config } from "dotenv";
config({ path: ".env.local" });

import { db } from "../src/db";
import {
  batches,
  charities,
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
  console.log("Очистка демо-данных...");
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
  await db.insert(transfers).values([
    {
      batchId: createdBatches[19].id,
      charityId: vyruchaem.id,
      quantity: "2",
      status: "requested",
      idempotencyKey: "seed-transfer-1",
    },
    {
      batchId: createdBatches[20].id,
      charityId: dobryDvor.id,
      quantity: "3",
      status: "completed",
      idempotencyKey: "seed-transfer-2",
      confirmedByUserId: (
        await db.select().from(users).where(eq(users.email, "manager@srokok.demo"))
      )[0]?.id,
    },
  ]);

  console.log("Готово. Магазины: «Соточка», получатель: «Выручаем».");
}

import { eq } from "drizzle-orm";

seed()
  .catch(err => {
    console.error("Ошибка seed:", err);
    process.exit(1);
  })
  .finally(() => process.exit(0));
