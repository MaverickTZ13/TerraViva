import { NextResponse } from 'next/server';

const PHYSICAL_ONLY_MSG =
  'El Libro de Reclamaciones de Tierra Viva Trujillo opera exclusivamente en modalidad física presencial y está disponible las 24 horas en Recepción (Av. América Sur 2855, Urb. El Golf, Trujillo).';

export async function GET() {
  return NextResponse.json(
    {
      mode: 'PHYSICAL_ONLY',
      message: PHYSICAL_ONLY_MSG,
      location: 'Tierra Viva Trujillo — Av. América Sur 2855, Urb. El Golf, Trujillo',
      schedule: '24/7 en Recepción',
    },
    { status: 200 }
  );
}

export async function POST() {
  return NextResponse.json(
    {
      error: PHYSICAL_ONLY_MSG,
      mode: 'PHYSICAL_ONLY',
    },
    { status: 410 }
  );
}
