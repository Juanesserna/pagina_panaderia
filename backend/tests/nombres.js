// Los nombres de personas solo admiten letras: el sufijo numérico de cada prueba se escribe con sílabas
// ("1234" → "Le Mi No Pu"), y así se encuentra después para borrarlo de la base de pruebas.
const SILABAS = ['Ka', 'Le', 'Mi', 'No', 'Pu', 'Ra', 'Se', 'Ti', 'Vu', 'Zo']

export const sufijoDePersona = (sufijo) => [...sufijo].map((d) => SILABAS[Number(d)]).join(' ')
