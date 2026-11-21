# ADR-003: PostgreSQL en Supabase y residencia por verificar antes de producción

**Estado:** Aceptado para MVP — 21 de noviembre de 2026.

## Decisión

Todos los datos persistentes del MVP —incluidos RAG, Trust Center y auditoría— se almacenan en PostgreSQL administrado por Supabase mediante Prisma. No se introduce una base vectorial, data warehouse o almacén adicional para IA. La configuración efectiva del proyecto determina su región y debe documentarse antes de producción.

## Consecuencias

Se simplifica el MVP y el inventario de datos. No se afirma residencia garantizada, transferencia internacional permitida ni cumplimiento normativo. DeepSeek y Cloudflare, si se habilitan, son receptores externos separados y requieren evaluación contractual, de seguridad y privacidad previa.
