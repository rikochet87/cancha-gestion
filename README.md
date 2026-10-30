# Gestión de Cancha — Turnos + Buffet (PWA)

Sistema para una cancha de fútbol 5: agenda de turnos, venta en el buffet con lector de código de barras, control de stock y caja diaria. Se instala como app en el celular, la tablet o la PC del mostrador.

## Funcionalidades

| Módulo | Qué hace |
|---|---|
| **Inicio** | Resumen del día: turnos, cobrado, ventas del buffet, productos para reponer |
| **Turnos** | Grilla por cancha y horario · reserva, seña, cobro (efectivo / transferencia / MP / tarjeta) · turnos fijos semanales · "no vino" · cancelación · WhatsApp de confirmación · no permite superponer turnos |
| **Buffet** | Punto de venta: escaneo con **pistola USB/Bluetooth** o **cámara del celular**, búsqueda por nombre, categorías, cálculo de vuelto, asociar la venta a un turno. Si el código no existe ofrece crear el producto |
| **Stock** | ABM de productos, stock mínimo, **ingreso de mercadería escaneando**, ajustes por conteo físico, historial de movimientos, exportar a CSV (Excel) |
| **Caja** | Ingresos por período, por medio de pago, ganancia del buffet, más vendidos, anulación de ventas (devuelve stock) |
| **Ajustes** | Nombre del negocio, horario de apertura/cierre, duración del turno, canchas y precios |

## Probarlo ya (modo demo)

```bash
npm install
npm run dev
```

Abrí http://localhost:5173. Sin archivo `.env` la app arranca en **modo demo** con datos de ejemplo guardados en el navegador — ideal para mostrársela al cliente.

## Pasar a producción con Supabase

1. Crear un proyecto gratis en https://supabase.com
2. **SQL Editor → New query**: pegar todo `supabase/schema.sql` y ejecutar (**Run**).
3. **Authentication → Users → Add user**: crear el usuario del dueño (y uno por empleado). En *Authentication → Sign In / Providers* conviene desactivar "Allow new users to sign up" para que nadie más pueda registrarse.
4. Copiar `.env.example` como `.env` y completar con **Project Settings → API** (`Project URL` y `anon public key`).
5. `npm run dev` → ahora pide login y los datos quedan en la nube, sincronizados entre dispositivos.

## Publicar (hosting gratuito)

La cámara y la instalación como app **requieren HTTPS**. Opciones gratuitas:

- **Vercel** o **Netlify**: importar el repo, comando `npm run build`, carpeta `dist`, y cargar las dos variables `VITE_SUPABASE_*` en el panel.
- Para que las rutas funcionen al recargar, Netlify necesita un archivo `public/_redirects` con `/* /index.html 200` (Vercel lo resuelve solo con un `vercel.json` de rewrites si hiciera falta).

Luego, desde el celular: abrir la URL en Chrome → menú → **Instalar app** (en iPhone: Safari → Compartir → *Agregar a inicio*).

## Lector de código de barras

- **Pistola USB / Bluetooth**: funciona como teclado. No hace falta hacer clic en ningún campo: en Buffet, Stock e Ingreso de mercadería la app detecta la lectura (teclas muy rápidas + Enter). Configurar la pistola para que envíe **Enter** al final (viene así de fábrica en casi todas).
- **Cámara**: botón *Escanear*. Lee EAN-13, EAN-8, UPC, Code 128, Code 39, ITF y QR.

## Estructura

```
supabase/schema.sql      Tablas, funciones atómicas (venta, ingreso, ajuste, anulación) y seguridad
src/lib/api-supabase.ts  Acceso a datos en Supabase
src/lib/api-local.ts     Misma API en modo demo (localStorage)
src/hooks/useBarcodeScanner.ts   Detección de pistola lectora
src/components/CameraScanner.tsx Lector con cámara (zxing)
src/pages/               Inicio, Turnos, Buffet, Stock, Caja, Ajustes
```

Stack: React 19 · Vite · TypeScript · Tailwind 4 · vite-plugin-pwa · Supabase · zxing.
