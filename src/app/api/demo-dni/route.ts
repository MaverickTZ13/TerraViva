import { NextRequest, NextResponse } from 'next/server';
import { getDemoDniList, lookupDemoDni } from '@/lib/demo-dni';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const dni = searchParams.get('dni');

  if (dni) {
    const record = lookupDemoDni(dni);
    if (!record) {
      return NextResponse.json(
        {
          error:
            'DNI no encontrado en el padrón demo. Use 45821930, 71234568 (mayores) o 78901234 (menor de 17 años).',
        },
        { status: 404 }
      );
    }
    return NextResponse.json({ record });
  }

  return NextResponse.json({ records: getDemoDniList() });
}
