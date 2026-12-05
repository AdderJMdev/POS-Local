import pypandoc

content = r"""---
name: matcha-mocha-color-system
description: Guía de diseño para crear interfaces y piezas visuales con una paleta cálida de marrones, cremas y verdes suaves inspirada en Matcha & Mocha.
---

# Matcha & Mocha — Color System Skill

## Propósito

Usa esta guía al diseñar interfaces, temas de escritorio, sitios web, aplicaciones, dashboards, presentaciones o piezas gráficas que necesiten una estética natural, cálida, minimalista y tranquila.

La identidad visual combina:
- **Cremas:** superficies claras, fondos y espacios de descanso.
- **Marrones:** estructura, texto, profundidad y acentos cálidos.
- **Verdes suaves:** identidad, estados positivos y elementos secundarios.

El resultado debe sentirse orgánico, legible, equilibrado y contemporáneo; evita una apariencia demasiado saturada o rústica.

## Paleta principal: Matcha & Mocha

| Nombre | HEX | Uso recomendado |
|---|---|---|
| Cream | `#E8DCC8` | Fondo cálido y superficies principales |
| Latte | `#C3AA8C` | Superficies secundarias, bordes suaves y elementos neutros |
| Mocha | `#8A674D` | Acentos marrones, botones secundarios y detalles |
| Sage | `#A8B69A` | Elementos secundarios, selección y decoración |
| Matcha Cream | `#D5DDC4` | Superficies verdes suaves y paneles destacados |
| Olive | `#586B50` | Acciones principales, enlaces y acentos de alto contraste |

### Distribución sugerida

Como punto de partida, aplica la regla **60 / 30 / 10**:

- **60 % crema:** fondos y superficies amplias.
- **30 % verde:** navegación, paneles secundarios y áreas de identidad.
- **10 % marrón:** acciones puntuales, texto destacado y detalles.

No es una regla rígida: prioriza siempre la jerarquía visual y el contraste.

## Tokens recomendados

```css
:root {
  /* Base */
  --color-cream: #E8DCC8;
  --color-latte: #C3AA8C;

  /* Marrones */
  --color-mocha: #8A674D;

  /* Verdes */
  --color-sage: #A8B69A;
  --color-matcha-cream: #D5DDC4;
  --color-olive: #586B50;

  /* Texto y superficies */
  --color-text: #342D26;
  --color-text-muted: #66594C;
  --color-surface: #F4EEE4;
  --color-border: #CFC1AD;
}
```

Los tokens de texto, superficie y borde son sugerencias funcionales derivadas de la paleta; comprueba su contraste en el contexto real antes de publicarlos.

## Reglas de aplicación

### Fondos y superficies
- Usa `#F4EEE4` o `#E8DCC8` para fondos amplios.
- Reserva `#D5DDC4` para paneles, tarjetas o bloques que deban diferenciarse sin competir con el contenido.
- Usa `#C3AA8C` con moderación en superficies secundarias.
- Evita colocar grandes áreas de `#8A674D` o `#586B50` una junto a otra si la interfaz empieza a sentirse pesada.

### Texto y contraste
- Usa un marrón muy oscuro, como `#342D26`, para texto sobre fondos crema.
- Usa crema claro, como `#F4EEE4`, para texto sobre `#586B50` o `#8A674D`.
- No uses `#A8B69A` o `#C3AA8C` como color de texto pequeño sobre fondos claros.
- Verifica contraste para texto normal, texto grande, iconos funcionales y controles. Como referencia de accesibilidad, apunta a WCAG AA: 4.5:1 para texto normal y 3:1 para texto grande y componentes gráficos relevantes.

### Componentes de interfaz
- **Acción principal:** fondo `#586B50`, texto `#F4EEE4`.
- **Acción secundaria:** fondo `#D5DDC4`, texto `#342D26`.
- **Tarjetas:** fondo `#F4EEE4`, borde `#CFC1AD`.
- **Navegación activa:** verde oliva con texto crema, o un fondo matcha con texto oscuro si se necesita una selección más discreta.
- **Estados positivos:** pueden usar los verdes, pero acompáñalos con texto o iconos; no dependas solo del color.
- **Estados de error y advertencia:** utiliza colores semánticos accesibles y diferenciados. No fuerces el verde o el marrón para representar todos los estados.

## Dirección estética

Palabras clave:
- orgánico
- minimalista
- cálido
- natural
- sereno
- mate
- artesanal contemporáneo

Recomendaciones:
- Prefiere superficies planas o sombras muy sutiles.
- Usa radios moderados y espaciado generoso.
- Combina tipografía sans-serif legible con una serif discreta solo si el proyecto pide un toque editorial.
- Evita degradados intensos, verdes neón, marrones rojizos muy saturados y exceso de efectos brillantes.
- Mantén una jerarquía clara: fondo crema, estructura verde y acentos marrones.

## Variantes de la paleta

### Sage & Beige
Para una estética más clara y relajante. Aumenta el uso de crema y salvia; reduce el marrón oscuro.

### Mocha & Olive
Para una estética más sobria y elegante. Da más presencia al mocha y al verde oliva, conservando superficies crema para evitar que el diseño se vuelva pesado.

### Matcha Latte
Para una estética pastel y fresca. Prioriza `#D5DDC4`, `#A8B69A` y `#E8DCC8`.

### Forest & Chocolate
Para una estética más profunda. Usa verdes y marrones oscuros como acentos, no como sustitutos de todos los fondos claros.

## Flujo de trabajo

Cuando se solicite un diseño con esta identidad:

1. Identifica el medio: interfaz, web, escritorio, documento o gráfico.
2. Define el fondo principal y la jerarquía de superficies.
3. Asigna roles semánticos a los colores; no elijas colores de forma aislada.
4. Define colores de texto y comprueba el contraste.
5. Aplica la paleta a estados interactivos: normal, hover, activo, foco, deshabilitado y error.
6. Revisa el resultado en pantallas claras y oscuras si corresponde.
7. Mantén consistencia mediante tokens reutilizables.

## Instrucción para la skill

Al generar propuestas visuales con esta paleta, entrega:
- los colores con nombre y código HEX;
- el rol de cada color;
- una distribución sugerida;
- ejemplos de aplicación en los componentes relevantes;
- observaciones de contraste y accesibilidad.

No inventes que una combinación cumple WCAG: calcula o verifica el contraste antes de afirmarlo. Si el usuario proporciona una plataforma o framework, adapta los tokens a ese formato sin alterar los colores base salvo que lo solicite.
"""

output_path = "/mnt/data/SKILL.md"
pypandoc.convert_text(content, "md", format="md", outputfile=output_path, extra_args=["--standalone"])
print(output_path)
