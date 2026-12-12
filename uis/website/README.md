# `uis/website/` — Web Corporativa Nexova Solutions

Sitio web público de Nexova Solutions. Ruta de inicio: `/`

## Tech Stack

- **Framework:** Next.js 15 (App Router)
- **Language:** TypeScript
- **Styling:** Tailwind CSS v4
- **Runtime:** React 19

## Estructura

```text
uis/website/
├── src/
│   ├── app/
│   │   ├── layout.tsx          # Layout raíz (metadata, font, global styles)
│   │   ├── page.tsx            # Página de inicio (/)
│   │   └── globals.css         # Design tokens y estilos globales
│   └── components/
│       ├── Header.tsx          # Navbar fija con menú móvil
│       ├── Hero.tsx            # Sección principal (headline + CTAs)
│       ├── ServiceCard.tsx     # Card reutilizable de servicio
│       ├── Services.tsx        # Grid de 3 servicios de Nexova
│       ├── Stats.tsx           # Números clave de la empresa
│       ├── About.tsx           # Sección "Sobre nosotros"
│       ├── CTA.tsx             # Call to action de contacto
│       └── Footer.tsx          # Pie de página
├── public/
│   ├── application.html        # Formulario de aplicación pública (/application.html)
│   └── validation.js           # Validación accesible del formulario
├── package.json
├── tsconfig.json
├── next.config.js
└── postcss.config.mjs
```

## Identidad Visual

| Token              | Valor                 | Uso                                               |
| ------------------ | --------------------- | ------------------------------------------------- |
| **Primary (Navy)** | `#1a3a8a`             | Headlines, botones principales, fondos de sección |
| **Accent (Teal)**  | `#0d9488`             | Acentos, badges, estadísticas, hover states       |
| **Neutral**        | `#f9fafb` → `#111827` | Fondos, texto, bordes                             |

**Tipografías:**

- Headings: Plus Jakarta Sans (bold/extrabold)
- Body: Inter (regular/medium)

## Cómo ejecutar

Desde la raíz del repositorio, el website público puede ejecutarse junto al Tracker (puerto 3000) y al Backoffice (puerto 3001) usando el puerto 3002:

```bash
cd uis/website
npm install
npm run dev -- --port 3002
```

El sitio estará disponible en `http://localhost:3002`. Si ejecutas solo el website, puedes usar el puerto predeterminado con `npm run dev` y abrir `http://localhost:3000`. El sitio es público y no necesita la API Nexova ni autenticación.

## Formulario de aplicación

El formulario público está en `public/application.html` y Next.js lo sirve en
`/application.html`. El botón **Aplicar a Nexova** del Hero enlaza a esta ruta.
Incluye datos personales y profesionales alineados con el briefing de Nexova,
marcado Schema.org JSON-LD de tipo `Organization`, diseño responsive con clases
Tailwind y validación en cliente desde `public/validation.js`. La validación se
realiza al perder foco, al editar los campos y al intentar enviar. El envío es
una simulación local: no almacena ni transmite datos y todavía no está conectado
a un backend.

## Componentes Reutilizables

| Componente    | Props                                      | Descripción                                        |
| ------------- | ------------------------------------------ | -------------------------------------------------- |
| `Header`      | —                                          | Navbar fija con logo, nav links y menú móvil       |
| `Hero`        | —                                          | Sección principal con headline, subheadline y CTAs |
| `ServiceCard` | `icon`, `title`, `description`, `features` | Card reutilizable para cualquier servicio          |
| `Services`    | —                                          | Grid de servicios (usa `ServiceCard`)              |
| `Stats`       | —                                          | Números clave de la empresa                        |
| `About`       | —                                          | Sección "Sobre nosotros" con valores               |
| `CTA`         | —                                          | Call to action con email y teléfono                |
| `Footer`      | —                                          | Pie de página con links y contacto                 |

## Notas

- La web está alineada con el briefing de Nexova Solutions (CONTEXT-nexova-briefing.es.md)
- Los datos de contacto y servicios son placeholders — reemplazar con datos reales
- El diseño es responsive (mobile-first)
- SEO optimizado con metadata en `layout.tsx`
