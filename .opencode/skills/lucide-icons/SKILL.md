---
name: lucide-icons
description: Implementa y mantiene iconos de Lucide en aplicaciones web basadas en Node.js. Úsala cuando debas instalar, seleccionar, integrar, personalizar, reemplazar o estandarizar iconos en proyectos React, HTML, CSS o JavaScript.
---

# Skill: Lucide Icons para aplicaciones web con Node.js

## Objetivo

Usar **Lucide** como biblioteca de iconos predeterminada en la aplicación. Priorizar iconos SVG accesibles, consistentes, ligeros y fáciles de mantener.

Documentación oficial:
- Sitio y catálogo: https://lucide.dev/icons/
- Documentación: https://lucide.dev/guide/
- Paquetes: https://lucide.dev/guide/packages/lucide-react

## 1. Antes de implementar

1. Inspecciona `package.json` y la estructura del proyecto.
2. Identifica el framework y el entorno:
   - React: usar `lucide-react`.
   - Vue: usar `lucide-vue-next`.
   - Svelte: usar `@lucide/svelte`.
   - HTML/JavaScript sin framework: usar `lucide` o SVG individuales según el flujo de build.
3. Comprueba si Lucide ya está instalado antes de añadir dependencias.
4. Sigue el gestor de paquetes existente (`npm`, `pnpm`, `yarn` o `bun`). No cambies de gestor.
5. No asumas que el proyecto usa React solo porque utiliza Node.js.

## 2. Instalación

### React

```bash
npm install lucide-react
```

Ejemplo:

```jsx
import { House, Search, Settings, User } from "lucide-react";

export function Navigation() {
  return (
    <nav aria-label="Navegación principal">
      <a href="/" aria-label="Inicio">
        <House size={20} aria-hidden="true" />
      </a>
      <a href="/search" aria-label="Buscar">
        <Search size={20} aria-hidden="true" />
      </a>
      <a href="/settings" aria-label="Configuración">
        <Settings size={20} aria-hidden="true" />
      </a>
      <a href="/profile" aria-label="Perfil">
        <User size={20} aria-hidden="true" />
      </a>
    </nav>
  );
}
```

### HTML y JavaScript sin framework

Si el proyecto tiene un proceso de bundling con npm:

```bash
npm install lucide
```

```js
import { createIcons, House, Search, Settings } from "lucide";

createIcons({
  icons: {
    House,
    Search,
    Settings,
  },
});
```

```html
<i data-lucide="house" aria-hidden="true"></i>
<i data-lucide="search" aria-hidden="true"></i>
<i data-lucide="settings" aria-hidden="true"></i>
```

Ejecuta `createIcons()` después de que los elementos estén presentes en el DOM. Si el contenido se vuelve a renderizar dinámicamente, vuelve a ejecutar la inicialización después de insertar los nuevos elementos. Evita inicializaciones repetidas innecesarias.

Consulta la documentación oficial de la versión instalada antes de usar APIs específicas.

## 3. Selección de iconos

- Busca primero en el catálogo oficial: https://lucide.dev/icons/
- Usa el nombre oficial del icono y respeta las mayúsculas del export de cada paquete.
- Elige iconos por su significado, no solo por su apariencia.
- Prioriza símbolos reconocibles y convenciones comunes:
  - Inicio: `House`
  - Buscar: `Search`
  - Ajustes: `Settings`
  - Usuario: `User`
  - Notificaciones: `Bell`
  - Añadir: `Plus`
  - Cerrar: `X`
  - Menú: `Menu`
  - Editar: `Pencil`
  - Eliminar: `Trash2`
  - Descargar: `Download`
  - Filtrar: `Filter`
- Verifica que el nombre exista en la versión instalada. Si no existe, busca una alternativa oficial; no inventes nombres ni dibujes sustitutos sin necesidad.
- No uses emojis como sustitutos de iconos de interfaz.

## 4. Consistencia visual

Mantén un sistema común para toda la aplicación:

| Contexto | Tamaño recomendado |
|---|---:|
| Iconos inline | 16 px |
| Botones y campos | 18–20 px |
| Navegación | 20–22 px |
| Acciones destacadas | 24 px |
| Ilustraciones o estados vacíos | 32–48 px |

Reglas:
- Usa `strokeWidth={2}` como punto de partida; ajusta de forma global si el diseño lo requiere.
- Mantén tamaños y grosores coherentes entre elementos del mismo nivel.
- Usa `currentColor`/la propiedad `color` heredada para integrarse con el tema.
- Evita aplicar colores arbitrarios directamente a cada icono.
- No mezcles iconos Lucide con otras familias salvo que exista una necesidad concreta y documentada.
- No uses rellenos o transformaciones CSS que alteren la silueta original sin una razón de diseño.

Ejemplo React:

```jsx
<Settings
  size={20}
  strokeWidth={2}
  className="icon"
  aria-hidden="true"
/>
```

```css
.icon {
  color: currentColor;
  flex-shrink: 0;
}
```

## 5. Accesibilidad

- Los iconos decorativos deben llevar `aria-hidden="true"`.
- Un botón que solo contiene un icono debe tener un nombre accesible mediante `aria-label` o texto visualmente oculto.
- Si el icono acompaña texto visible, normalmente debe ser decorativo.
- No comuniques estados únicamente mediante un icono o un color.
- Usa elementos semánticos (`button`, `a`) para acciones y navegación; no conviertas un SVG en un control interactivo.

Ejemplo:

```jsx
<button type="button" aria-label="Cerrar diálogo">
  <X size={20} aria-hidden="true" />
</button>
```

## 6. Patrones de implementación

### Botón con icono y texto

```jsx
import { Plus } from "lucide-react";

<button type="button" className="button">
  <Plus size={18} aria-hidden="true" />
  <span>Crear elemento</span>
</button>
```

### Icono según estado

```jsx
import { Check, CircleAlert, LoaderCircle } from "lucide-react";

function StatusIcon({ status }) {
  const common = {
    size: 18,
    "aria-hidden": true,
  };

  switch (status) {
    case "success":
      return <Check {...common} />;
    case "loading":
      return <LoaderCircle {...common} className="spin" />;
    case "error":
      return <CircleAlert {...common} />;
    default:
      return null;
  }
}
```

```css
.spin {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .spin {
    animation: none;
  }
}
```

## 7. Rendimiento y mantenimiento

- En React, importa iconos directamente desde `lucide-react`; evita importar toda la colección o crear registros globales innecesarios.
- Reutiliza componentes cuando un mismo icono y patrón aparezcan en varias partes de la aplicación.
- Evita crear wrappers para cada icono si no aportan consistencia, tipado o comportamiento.
- No descargues ni copies SVG manualmente si el paquete ya resuelve el caso.
- No añadas dependencias adicionales para resolver algo que Lucide ya ofrece.
- Respeta las convenciones del proyecto para componentes, estilos y aliases.
- No edites archivos generados dentro de `node_modules`.

## 8. Reglas para agentes de programación

Al modificar la aplicación:

1. Revisa el contexto del componente y el diseño existente.
2. Comprueba si ya existe un componente de icono o una convención compartida.
3. Busca el icono en el catálogo oficial.
4. Usa el paquete adecuado al framework detectado.
5. Conserva las dimensiones, colores y estados visuales del sistema de diseño.
6. Añade atributos de accesibilidad.
7. Comprueba que el icono se renderiza y que no hay errores de importación.
8. No reemplaces iconos existentes de forma masiva sin que sea necesario.
9. No cambies la arquitectura, el framework o el gestor de paquetes para incorporar Lucide.
10. Si no hay un icono adecuado, explica la limitación y propone la alternativa más cercana.

## 9. Lista de verificación

Antes de terminar, comprueba:

- [ ] Se detectó correctamente el framework.
- [ ] Se utilizó el paquete Lucide apropiado.
- [ ] Los nombres de los iconos existen en la versión instalada.
- [ ] Los tamaños y grosores son consistentes.
- [ ] Los iconos decorativos están ocultos a tecnologías de asistencia.
- [ ] Los controles con icono tienen nombre accesible.
- [ ] No se introdujeron dependencias innecesarias.
- [ ] La aplicación compila y no muestra errores de consola.

## Principio general

**Lucide debe funcionar como un sistema visual coherente, no como una colección de símbolos aislados.** Prioriza claridad semántica, consistencia, accesibilidad y simplicidad.
