#!/usr/bin/env node

const REQUESTS = 10;
const TIMEOUT_MS = 30000;

async function download(url) {
  const start = performance.now();
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });

  if (!res.ok) {
    throw new Error(`сервер ответил ${res.status} ${res.statusText}`);
  }

  // читаем тело по частям: так запрос считается завершённым только после
  // последнего байта, и большой файл не держится в памяти целиком
  let bytes = 0;
  for await (const chunk of res.body) {
    bytes += chunk.length;
  }

  return { bytes, ms: performance.now() - start };
}

function toMB(bytes) {
  return (bytes / 1e6).toFixed(2);
}

async function main() {
  const url = process.argv[2];

  if (!url) {
    console.log('Использование: node speedtest.js <url>');
    process.exit(1);
  }

  try {
    new URL(url);
  } catch {
    console.error(`Некорректный адрес: ${url}`);
    process.exit(1);
  }

  console.log(`Скачиваю ${url} ${REQUESTS} раз\n`);

  const results = [];
  for (let i = 1; i <= REQUESTS; i++) {
    try {
      const r = await download(url);
      results.push(r);
      console.log(`#${i}: ${toMB(r.bytes)} МБ за ${Math.round(r.ms)} мс`);
    } catch (err) {
      console.log(`#${i}: ошибка, ${err.message}`);
    }
  }

  if (results.length === 0) {
    console.error('\nНи один запрос не прошёл, посчитать скорость не получится');
    process.exit(1);
  }

  const totalBytes = results.reduce((sum, r) => sum + r.bytes, 0);
  const totalMs = results.reduce((sum, r) => sum + r.ms, 0);
  const avgMs = totalMs / results.length;

  const seconds = totalMs / 1000;
  const mbits = (totalBytes * 8) / 1e6 / seconds;
  const mbytes = totalBytes / 1e6 / seconds;

  console.log('');
  console.log(`Успешных запросов: ${results.length} из ${REQUESTS}`);
  console.log(`Среднее время запроса: ${Math.round(avgMs)} мс`);
  console.log(`Всего скачано: ${toMB(totalBytes)} МБ`);
  console.log(`Скорость: ${mbits.toFixed(2)} Мбит/с (${mbytes.toFixed(2)} МБ/с)`);
}

main();
