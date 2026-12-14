# TERO

Prototipo de videojuego arcade 2D en JavaScript con Phaser 3 y Vite, preparado para evolucionar hacia una aplicación Android mediante Capacitor.

## Requisitos

- Node.js 20.19+ o 22.12+
- npm

## Desarrollo local

```sh
npm install
npm run dev
```

## Compilación web

```sh
npm run build
npm run preview
```

La escena inicial usa una resolución lógica de 360 × 640 (proporción 9:16) y escala el canvas para ajustarlo a la pantalla sin deformarlo. Vite publica rutas relativas para facilitar una futura integración con Capacitor.
