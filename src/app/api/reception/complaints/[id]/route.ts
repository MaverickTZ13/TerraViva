import { NextResponse } from 'next/server';

export async function PATCH() {
  return NextResponse.json(
    {
      error:
        'El Libro de Reclamaciones de Tierra Viva Trujillo opera exclusivamente en modalidad física presencial en Recepción.',
      mode: 'PHYSICAL_ONLY',
    },
    { status: 410 }
  );
}
