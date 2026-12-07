import { NextRequest, NextResponse } from 'next/server';
import { getServerSecret } from '@/lib/server-env';
import { validateRuc } from '@/lib/validators';

interface ApisPeruRucResponse {
  success?: boolean;
  ruc?: string;
  razonSocial?: string;
  direccion?: string;
  departamento?: string;
  provincia?: string;
  distrito?: string;
  estado?: string;
  condicion?: string;
  message?: string;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const ruc = (searchParams.get('ruc') || '').trim();

  if (!validateRuc(ruc)) {
    return NextResponse.json(
      {
        error:
          'El RUC debe tener exactamente 11 dígitos numéricos y empezar con 10 o 20.',
      },
      { status: 400 }
    );
  }

  const token = getServerSecret('RENIEC_API_TOKEN');
  if (!token) {
    return NextResponse.json(
      { error: 'La consulta automática de RUC no está configurada en el servidor.' },
      { status: 503 }
    );
  }

  try {
    const apiUrl = `https://dniruc.apisperu.com/api/v1/ruc/${encodeURIComponent(ruc)}?token=${encodeURIComponent(token)}`;
    const upstream = await fetch(apiUrl, {
      headers: { Accept: 'application/json' },
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { error: `No se pudo consultar el RUC ${ruc} en SUNAT.` },
        { status: 404 }
      );
    }

    const data = (await upstream.json()) as ApisPeruRucResponse;
    if (!data || data.success === false || !data.razonSocial) {
      return NextResponse.json(
        { error: `No se encontró información en SUNAT para el RUC ${ruc}.` },
        { status: 404 }
      );
    }

    const locationParts = [data.distrito, data.provincia, data.departamento]
      .filter((p) => p && p.trim() && p.trim() !== '-')
      .join(', ');
    const baseDir = (data.direccion || '').trim();
    const fiscalAddress =
      baseDir && baseDir !== '-'
        ? baseDir
        : locationParts || 'Dirección fiscal no registrada en padrón';

    return NextResponse.json({
      source: 'SUNAT_LIVE',
      record: {
        ruc: data.ruc || ruc,
        businessName: data.razonSocial.trim(),
        fiscalAddress,
        estado: data.estado || null,
        condicion: data.condicion || null,
      },
    });
  } catch (err) {
    console.error('SUNAT RUC lookup error:', err);
    return NextResponse.json(
      { error: 'Error al conectar con el servicio de consulta SUNAT.' },
      { status: 502 }
    );
  }
}
