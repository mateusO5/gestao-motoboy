export type RouteDefinition = {
  id: string
  name: string
  valueCents: number
  priorityOrder: number | null
}

export const DEFAULT_ALLOWANCE_CENTS = 3500
export const DIEGO_ALLOWANCE_CENTS = 5500

export const INITIAL_ROUTES: RouteDefinition[] = [
  { id: 'pituba', name: 'Pituba', valueCents: 800, priorityOrder: 1 },
  { id: 'itaigara', name: 'Itaigara', valueCents: 800, priorityOrder: 2 },
  { id: 'nordeste', name: 'Nordeste', valueCents: 800, priorityOrder: null },
  { id: 'amaralina', name: 'Amaralina', valueCents: 800, priorityOrder: 6 },
  { id: 'caminho-das-arvores', name: 'Caminho das Árvores', valueCents: 900, priorityOrder: 3 },
  { id: 'costa-azul', name: 'Costa Azul', valueCents: 900, priorityOrder: 4 },
  { id: 'candeal', name: 'Candeal', valueCents: 900, priorityOrder: 7 },
  { id: 'pituba-perto', name: 'Pituba ( perto )', valueCents: 600, priorityOrder: 8 },
  { id: 'cidade-jardim', name: 'Cidade Jardim', valueCents: 900, priorityOrder: null },
  { id: 'horto-florestal', name: 'Horto Florestal', valueCents: 900, priorityOrder: null },
  { id: 'rio-vermelho', name: 'Rio Vermelho', valueCents: 900, priorityOrder: null },
  { id: 'brotas', name: 'Brotas', valueCents: 1000, priorityOrder: null },
  { id: 'armacao', name: 'Armação', valueCents: 1000, priorityOrder: 5 },
  { id: 'stiep', name: 'Stiep', valueCents: 1000, priorityOrder: null },
  { id: 'cabula', name: 'Cabula', valueCents: 1300, priorityOrder: null },
  { id: 'horto-bela-vista', name: 'Horto Bela Vista', valueCents: 1300, priorityOrder: null },
  { id: 'santa-teresa', name: 'Santa Teresa', valueCents: 1300, priorityOrder: null },
  { id: 'imbui', name: 'Imbui', valueCents: 1300, priorityOrder: null },
  { id: 'eng-brotas', name: 'Eng. Brotas', valueCents: 1300, priorityOrder: null },
  { id: 'pernambues', name: 'Pernambues', valueCents: 1200, priorityOrder: null },
  { id: 'federacao', name: 'Federação', valueCents: 1200, priorityOrder: null },
  { id: 'eng-federacao', name: 'Eng. Federação', valueCents: 1200, priorityOrder: null },
  { id: 'boca-do-rio', name: 'Boca do Rio', valueCents: 1500, priorityOrder: null },
  { id: 'pituacu', name: 'Pituaçu', valueCents: 1500, priorityOrder: null },
  { id: 'parque-bela-vista', name: 'Parque Bela Vista', valueCents: 900, priorityOrder: null },
  { id: 'ondina', name: 'Ondina', valueCents: 1500, priorityOrder: null },
  { id: 'luiz-anselmo', name: 'Luiz Anselmo', valueCents: 1500, priorityOrder: null },
  { id: 'graca', name: 'Graça', valueCents: 1500, priorityOrder: null },
  { id: 'garcia', name: 'Garcia', valueCents: 1500, priorityOrder: null },
  { id: 'canela', name: 'Canela', valueCents: 1500, priorityOrder: null },
  { id: 'apipema', name: 'Apipema', valueCents: 1500, priorityOrder: null },
  { id: 'matatu', name: 'Matatu', valueCents: 1500, priorityOrder: null },
  { id: 'campo-grande', name: 'Campo Grande', valueCents: 1600, priorityOrder: null },
  { id: 'dois-de-julho', name: 'Dois de Julho', valueCents: 1600, priorityOrder: null },
  { id: 'barra', name: 'Barra', valueCents: 1600, priorityOrder: null },
  { id: 'barris', name: 'Barris', valueCents: 1600, priorityOrder: null },
]
