export interface Discipline {
    index: string
    name: string
    hours: {
      total: number
      lectures: number
      practice: number
      labs: number
    }
    semesters: Record<string, number>
  }
  