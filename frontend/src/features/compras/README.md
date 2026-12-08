# features/compras

Módulo de órdenes de compra. Sigue la misma base que `features/ventas` (constants / utils) y la
estructura estándar de los módulos (pages / components / hooks / services).

```
compras/
├── index.js                       exporta ComprasPage
├── pages/ComprasPage.jsx          SOLO arma la pantalla (hooks + components). Sin lógica de negocio
├── components/                    piezas visuales; todo viene de '@shared/ui', nada de copias locales
│   ├── ComprasKpis · ComprasToolbar · FiltrosComprasPanel · ComprasTable
│   ├── NuevaCompraModal (+ ItemCompraForm) · DetalleCompraModal
│   ├── CambiarEstadoModal · ExportarComprasModal
│   └── Campo (etiqueta + control)   (los toasts son los compartidos: @shared/notifications)
├── hooks/
│   ├── useCompras.js              carga, búsqueda, filtros, orden, paginación, KPIs y operaciones
│   └── useNuevaCompraForm.js      estado del formulario "Nueva orden de compra"
├── services/comprasService.js     acceso a datos: backend /api/compras; lee y crea proveedores e insumos con los servicios de sus módulos
├── constants/compras.constants.js estados, variantes, categorías, PAGE_SIZE, filtros vacíos
└── utils/comprasHelpers.js        funciones puras: reglas, fechas, dinero, filtros, orden, KPIs
```

## Relación con Proveedores e Insumos

- Proveedores e insumos NO tienen copia aquí: se leen de `features/proveedores` y `features/insumos`.
  Una compra nueva solo ofrece los activos; los botones "+" los crean en su módulo.
- Al registrar una compra, el backend guarda todo junto (o nada): la compra, sus líneas y un lote por línea.
  El lote suma su cantidad al stock del insumo y el costo máximo sube si el costo neto por unidad lo supera.
- Una compra solo se registra o se anula: no se edita ni se elimina. Al anular, sus lotes quedan como historial
  y dejan de contar en el stock (el costo máximo no baja). No se puede anular si ya se usó parte de algún lote.
- IVA: solo hay IVA total (en pesos), el de la factura; lo escribe el empleado que registra la compra.
  Las líneas no llevan IVA.
  Total = subtotal (con descuentos por línea) − descuento general + IVA total.

## Dónde va cada cosa

| Quiero...                                   | Toco...                                              |
|---------------------------------------------|------------------------------------------------------|
| Agregar/cambiar un estado o una categoría   | `constants/compras.constants.js`                     |
| Cambiar una regla (transición de estado...) | `utils/comprasHelpers.js`                            |
| Cambiar cómo se habla con la API            | `services/comprasService.js`                         |
| Cambiar cómo se ve una pieza                | el archivo de `components/` correspondiente          |
| Agregar un filtro                           | `filtrosVacios` + `filtrarCompras` + `FiltrosComprasPanel` |

## Normas que cumple (ver shared/ui/README.md y app/theme/README.md)

- Componentes base solo desde `@shared/ui`; sin `sx` en ellos (anchos con un `Box` alrededor).
- Sin colores `#hex`/`rgba()`: solo nombres del tema. Sin `fontSize`/`fontWeight`: solo variants de Typography.
- Dinero en pesos como número; el formato (`$45.000`) se aplica al mostrar con `formatearMoneda`.
- En `Stack` los alineados van en `sx` (MUI 9 ya no acepta `flexWrap`/`alignItems`/`justifyContent` como props).
