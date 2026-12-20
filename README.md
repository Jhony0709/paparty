# Don Pepo · Navidad

Party game familiar para la tele, con el móvil como mando.

## Arrancar

```bash
pnpm install
cp .env.example .env.local
pnpm dev            # http://localhost:3100
```

- `/` es la pantalla de la tele.
- `/i/<codigo>` es el mando de cada invitado (lo abre el QR de su postal).
- Antes de la apertura todo muestra la cuenta atrás. Para ensayar: `/abrir/<CLAVE_ENSAYO>`.

## Invitados y QR

1. Escribe los nombres en `data/invitados.json` con `"codigo": ""`.
2. `URL_BASE=https://tu-dominio pnpm invitados` rellena los códigos y deja un SVG por invitado en `qr/`.

Los códigos ya generados no cambian al volver a ejecutar. El dominio queda impreso en las postales: decídelo antes.
