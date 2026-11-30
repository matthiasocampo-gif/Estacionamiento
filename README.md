# Park Flow — Control financiero de estacionamientos

Microapp financiera con estética oscura y verde neón, diseñada para celular y escritorio. Proyecto independiente de los otros sistemas de Milanesa Pro.

**Estado:** primera versión en desarrollo. No está publicada ni habilitada para operación real.

## Tecnologías
- Next.js 15 + React + TypeScript
- Supabase (Auth, PostgreSQL y Row Level Security)
- Vercel para despliegue futuro
- Proyecto Supabase: `mszdqufsfqaulobgsnsq`, región São Paulo

## Funcionalidades iniciales
- Login de usuario autorizado
- Roles de cajero y administrador (asignados en `staff`)
- Tablero con recaudación de día, semana y mes
- Ingresos clasificados en horarios, estadías y mensualidades
- Separación de efectivo, transferencias y tarjetas
- Registro de gastos y retiros
- Apertura y cierre de turnos, arqueo y diferencias
- Historial por turno
- Datos reales de Supabase (sin datos de demostración)

## Criterios contables
- Ingresos = suma de todos los cobros, independientemente del medio de pago.
- Efectivo esperado = saldo de apertura + cobros en efectivo − gastos en efectivo − retiros.
- **Retiros no son gastos ni reducen la recaudación.**
- El saldo inicial tampoco es recaudación.
- La fecha de negocio del turno nocturno corresponde a su apertura.
- El administrador ve todos los turnos de su establecimiento; el cajero solo sus turnos.

## Puesta en marcha
1. Crear un archivo `.env.local` a partir de `.env.example`.
2. Configurar `NEXT_PUBLIC_SUPABASE_URL` y la **clave publicable** de Supabase (nunca la secret/service-role).
3. Ejecutar `npm install` y `npm run dev`.
4. En Supabase, crear un registro en `parking_sites`.
5. Invitar a los usuarios mediante **Authentication > Users**, y asignar `user_id`, `site_id`, nombre y rol en la tabla `staff`.
6. Probar la apertura, las distintas formas de cobro, los retiros y el arqueo antes de habilitar datos reales.

La migración SQL inicial se encuentra en `supabase/migrations/` y **ya fue aplicada al proyecto**; no ejecutarla nuevamente sobre la misma base.

## Pendientes obligatorios antes de producción
- Evitar carreras entre ingreso y cierre de turno mediante una operación transaccional en servidor.
- Traspaso automático y confirmado del saldo entre turnos.
- Auditoría de rectificaciones y anulaciones; los movimientos actuales son de solo inserción.
- Exportación a Excel/PDF; reportes completos sin límites de paginación.
- Validación con datos de prueba y varios cajeros, incluidas sesiones simultáneas.
- Configuración de personal desde el panel y permisos de administrador.
- Confirmar suscripción de Vercel apta para una aplicación comercial y cambiar repositorio a privado si se desea mantener código no público.

## Privacidad
No publicar contraseñas, claves privadas, datos de clientes ni archivos `.env.local` en GitHub.
