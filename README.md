# Dashboard · Bot de trading

Dashboard en React + Vite que muestra el desempeño del bot **solo en porcentajes** (sin montos de inversión).

## Arrancar

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # versión de producción en dist/
```

Sin configuración muestra **datos de ejemplo** (jun – dic 2026, 2–3 operaciones por día, 3 posiciones abiertas con precios simulados). Verás la etiqueta “Datos de ejemplo” hasta que conectes los reales.

## Qué muestra

0. Arriba: **desde cuándo se está ejecutando el bot** (primer día con operaciones).
1. **% promedio diario, semanal y mensual**, con cuántos periodos fueron positivos y el último, y **% anual estimado**.
2. **Gráfico de % de rendimiento** con opción Días / Semanas / Meses y una línea con el promedio.
3. **Acciones abiertas** con su % en tiempo real (se actualiza solo).
4. **Historial de operaciones cerradas** con su % de cierre.
5. **Logs de compra y venta**: cada orden como fila, con filtro Compras/Ventas y búsqueda por acción.

## Cómo se calculan los %

Se asume que **todas las compras son del mismo monto**:

- % de una operación = variación entre precio de compra y de venta, con comisiones descontadas.
- % de un día / semana / mes / año = **suma** de los % de las operaciones cerradas en ese periodo
  (equivale a la ganancia del periodo dividida por el monto de una compra).
  Ej.: +1%, −0.5% y +0.8% en un día → el día suma +1.3%.
- % promedio diario = media de los % de todos los días operados (igual para semana y mes).
- % promedio anual = **estimado**: promedio mensual × 12, porque todavía no hay un año completo de datos.

La lógica está en `src/lib/metrics.js`.

## Conectar con n8n (StockAgentV3)

`n8n/StockAgentV3-dashboard.json` es un flujo nuevo que aplica **las mismas reglas que StockAgentV2** pero guarda todo en **tablas nuevas**, sin tocar las del flujo actual:

- Compra si no tienes la acción, el día va ≤ +1% y el precio está ≤ −2% desde la apertura o ≤ −2.5% desde el máximo.
- Vende con ganancia > +2% (take profit) o pérdida < −5% (stop loss).
- Lee los precios de `last_api_request` (que StockAgentV2 actualiza cada 5 min), así que no gasta créditos de Twelve Data. Corre 2 minutos después del flujo actual e ignora precios con más de 12 minutos.
- Los nodos de **Alpaca vienen apagados**: no envía órdenes ni mensajes de Telegram, solo registra. Actívalos cuando apagues StockAgentV2 (con una credencial *Custom Auth* que tenga los headers `APCA-API-KEY-ID` y `APCA-API-SECRET-KEY`).
- Incluye el webhook `GET /webhook/bot-dashboard` que lee el dashboard.

### Pasos

1. Importa `n8n/StockAgentV3-dashboard.json` en n8n (menú ⋯ → *Import from file*).
2. Abre el nodo **Crear tablas (una vez)** y pulsa *Execute workflow*. Crea las tablas **bot_positions** y **bot_trades** con todas sus columnas (si ya existen, no hace nada).
3. Activa el flujo y copia la *Production URL* del nodo **Dashboard webhook**.
4. Crea `.env.local` en la raíz del proyecto y reinicia `npm run dev`:

   ```
   VITE_N8N_URL=https://TU-N8N/webhook/bot-dashboard
   VITE_REFRESH_SECONDS=300
   ```

Columnas que se crean:

- **bot_positions** (abiertas): symbol, buy_price, buy_time, buy_reason, from_open, from_high, day_change
- **bot_trades** (cerradas): symbol, buy_price, buy_time, buy_reason, sell_price, sell_time, sell_reason, pct, duration_min

Los nodos usan las tablas por su nombre, así que no hay que seleccionarlas a mano.

Los umbrales están al principio del nodo **Reglas compra/venta** por si quieres cambiarlos. El dashboard también entiende las tablas de StockAgentV2 (BUYS / TRANSACTIONS_REGISTER), aunque sin hora ni precio de compra en el historial.

## Conectar otra fuente de datos

Todo pasa por `src/data/source.js`.

### 1. Operaciones (`VITE_TRADES_URL`)

Lista en JSON o CSV. Una operación **sin `exitTime` ni `exitPrice` se considera abierta**.

| Campo | Ejemplo | Notas |
|---|---|---|
| `id` | `1` | opcional |
| `symbol` | `AAPL` | |
| `side` | `long` | opcional (`long` / `short`) |
| `entryTime` | `2026-12-14T10:50:00` | hora de compra |
| `entryPrice` | `190.09` | |
| `exitTime` | `2026-12-14T12:32:00` | vacío si sigue abierta; define el día de la operación |
| `exitPrice` | `190.58` | vacío si sigue abierta |
| `qty`, `fees` | `36`, `0.36` | opcionales; solo para descontar comisiones del % |

Ejemplos: `public/trades.example.json` y `public/trades.example.csv`.

### 2. Precios en vivo (`VITE_QUOTES_URL`, opcional)

Endpoint que responda `GET <url>?symbols=AAPL,MSFT` con `{ "AAPL": 191.23, "MSFT": 412.5 }`. Se consulta cada `VITE_REFRESH_SECONDS` segundos.

### Archivo `.env.local`

```
VITE_TRADES_URL=/trades.json
VITE_QUOTES_URL=http://localhost:8000/quotes
VITE_REFRESH_SECONDS=10
```

Si tu bot usa otros nombres de campos (por ejemplo `buy_price`), ajústalos en `normalizeTrade()`.

## Estructura

```
src/
  data/source.js        ← carga de operaciones y precios (lo único a cambiar)
  data/sampleTrades.js  ← datos de ejemplo
  lib/metrics.js        ← cálculo de %
  lib/format.js         ← formato de %, precios y fechas
  components/           ← indicadores, gráfico y tablas
  App.jsx               ← layout
```
