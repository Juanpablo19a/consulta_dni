async function proxyApisPeru(req, res, type, rawValue) {
  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, message: 'Método no permitido' });
  }

  const token = process.env.APISPERU_TOKEN;
  if (!token) {
    return res.status(500).json({
      success: false,
      message: 'Token de API no configurado en el servidor.',
    });
  }

  const value = String(rawValue || '').trim();
  const isDni = type === 'dni';
  const pattern = isDni ? /^\d{8}$/ : /^\d{11}$/;

  if (!pattern.test(value)) {
    return res.status(400).json({
      success: false,
      message: isDni
        ? 'El DNI debe tener exactamente 8 dígitos numéricos.'
        : 'El RUC debe tener exactamente 11 dígitos numéricos.',
    });
  }

  try {
    const response = await fetch(`https://dniruc.apisperu.com/api/v1/${type}/${value}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    });

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({
        success: false,
        message: data.message || 'Error al consultar el servicio externo.',
      });
    }

    return res.status(200).json(data);
  } catch {
    return res.status(502).json({
      success: false,
      message: 'No se pudo conectar con el servicio de consultas.',
    });
  }
}

module.exports = { proxyApisPeru };
