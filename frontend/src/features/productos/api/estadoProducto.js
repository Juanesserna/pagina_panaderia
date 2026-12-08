// Mapeo de estados entre la API (mayúsculas) y el frontend (título case).
// La API devuelve/recibe: 'ACTIVO' | 'INACTIVO' | 'AGOTADO' | 'STOCK_BAJO'
// El frontend muestra/usa: 'Activo' | 'Inactivo' | 'Agotado' | 'Stock bajo'
// Agotado y Stock bajo se calculan con el stock: se pueden filtrar, pero no se guardan.
export const ESTADOS_CALCULADOS = ['Agotado', 'Stock bajo']

export function estadoDesdeApi(estadoApi) {
  const mapa = {
    ACTIVO: 'Activo',
    INACTIVO: 'Inactivo',
    AGOTADO: 'Agotado',
    STOCK_BAJO: 'Stock bajo',
  };
  return mapa[estadoApi] || estadoApi;
}

export function estadoHaciaApi(estado) {
  const mapa = {
    Activo: 'ACTIVO',
    Inactivo: 'INACTIVO',
    Agotado: 'AGOTADO',
    'Stock bajo': 'STOCK_BAJO',
  };
  return mapa[estado] || estado;
}
