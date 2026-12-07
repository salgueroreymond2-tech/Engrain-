import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const schemaPath = join(root, 'backend/prisma/schema.prisma');
const migrationsPath = join(root, 'backend/prisma/migrations');
const docsPath = join(root, 'docs/database');
await mkdir(docsPath, { recursive: true });
const schema = await readFile(schemaPath, 'utf8');

function parseBlocks(keyword) {
  const results = [];
  const matcher = new RegExp(`^${keyword}\\s+(\\w+)\\s*\\{`, 'gm');
  let match;
  while ((match = matcher.exec(schema))) {
    let cursor = matcher.lastIndex;
    let depth = 1;
    let quote = false;
    let escaped = false;
    for (; cursor < schema.length && depth > 0; cursor += 1) {
      const character = schema[cursor];
      if (quote) {
        if (escaped) escaped = false;
        else if (character === '\\') escaped = true;
        else if (character === '"') quote = false;
      } else if (character === '"') quote = true;
      else if (character === '{') depth += 1;
      else if (character === '}') depth -= 1;
    }
    if (depth !== 0) throw new Error(`Unclosed Prisma ${keyword} block: ${match[1]}`);
    results.push({ name: match[1], body: schema.slice(matcher.lastIndex, cursor - 1) });
    matcher.lastIndex = cursor;
  }
  return results;
}

function readAttribute(text, attributeName) {
  const index = text.indexOf(`@${attributeName}`);
  if (index < 0) return null;
  let cursor = index + attributeName.length + 1;
  if (text[cursor] !== '(') return `@${attributeName}`;
  const start = cursor;
  let depth = 0;
  let quote = false;
  let escaped = false;
  for (; cursor < text.length; cursor += 1) {
    const character = text[cursor];
    if (quote) {
      if (escaped) escaped = false;
      else if (character === '\\') escaped = true;
      else if (character === '"') quote = false;
    } else if (character === '"') quote = true;
    else if (character === '(') depth += 1;
    else if (character === ')' && --depth === 0) return text.slice(index, cursor + 1);
  }
  throw new Error(`Unclosed Prisma attribute @${attributeName}`);
}

function attributeValue(attribute) {
  if (!attribute) return '';
  const open = attribute.indexOf('(');
  return open < 0 ? '' : attribute.slice(open + 1, -1).trim();
}

function cleanLine(line) {
  let quote = false;
  let escaped = false;
  for (let index = 0; index < line.length - 1; index += 1) {
    const character = line[index];
    if (quote) {
      if (escaped) escaped = false;
      else if (character === '\\') escaped = true;
      else if (character === '"') quote = false;
    } else if (character === '"') quote = true;
    else if (character === '/' && line[index + 1] === '/') return line.slice(0, index).trimEnd();
  }
  return line.trimEnd();
}

const purpose = {
  User: 'Account credentials, global role, and active status.',
  AuthSession: 'Hashed refresh-token sessions and revocation state.',
  PasswordResetToken: 'Hashed, expiring, single-use password reset tokens.',
  PrivacyDocument: 'Versioned privacy policies, terms, and optional notices.',
  PrivacyConsent: 'Append-only required acceptances and optional consent changes.',
  PrivacyRequest: 'Authenticated access, rectification, and deletion requests.',
  PrivacyRequestAction: 'Audit evidence for each privacy-request review or action.',
  N8nWorkflowEvent: 'Minimized transactional outbox events for user-managed n8n.',
  Organization: 'Workshop, dealership, and platform tenant records.',
  OrganizationMember: 'User roles and status within an organization.',
  Vehicle: 'Vehicle identity and current technical attributes.',
  VehicleOwnership: 'Current and historical vehicle ownership relationships.',
  VehicleAccessGrant: 'Vehicle-scoped permissions granted to a user, organization, or workshop.',
  Workshop: 'Workshop profile linked to its organization.',
  Device: 'Registered diagnostic adapters and vehicle/workshop association.',
  DiagnosticScan: 'OBD/manual diagnostic scan, provenance, and integrity metadata.',
  DiagnosticShare: 'Authorized sharing grants for diagnostic reports.',
  DiagnosticObservation: 'Normalized observations captured during a scan.',
  DiagnosticTroubleCode: 'DTC codes, severity, and status per scan.',
  DiagnosticMeasurement: 'Sensor readings linked to a diagnostic scan.',
  WorkOrder: 'Workshop work-order lifecycle for a vehicle.',
  WorkOrderLineItem: 'Procedures, diagnostic tasks, parts, and supplies in a work order.',
  MaintenanceRecord: 'Vehicle maintenance event and source/provenance.',
  ServiceProcedure: 'Labor and procedures attached to maintenance.',
  ServicePart: 'Parts and costs used in maintenance.',
  ServiceEvidence: 'Private-storage metadata and hashes for maintenance evidence.',
  EvidenceVerification: 'Human or system review of maintenance evidence.',
  WorkshopIdentityVerification: 'Review history for workshop identity claims.',
  VehicleTrustSignal: 'Integrity, provenance, and consistency signals for a vehicle.',
  VehicleDispute: 'Disputes about vehicle history or records.',
  MaintenanceServiceVerification: 'Append-only verification assessments for maintenance events.',
  MaintenanceVerificationEvidence: 'Evidence links supporting a maintenance verification.',
  VehicleDisputeEvidence: 'Evidence references attached to a vehicle dispute.',
  VehicleHistoryAudit: 'Append-only audit of history-affecting vehicle activity.',
  MaintenanceSchedule: 'Owner/workshop-configured upcoming maintenance reminders.',
  MaintenanceExpectation: 'Versioned expected-service intervals and their provenance.',
  HistoryCoverageEvaluation: 'Immutable snapshots of available records, gaps, and inconsistencies.',
  VehicleMileageLog: 'Historical mileage readings with source and actor.',
  VehicleEvent: 'Vehicle timeline events and event metadata.',
  VehicleTransfer: 'Ownership-transfer requests and their lifecycle.',
  ExternalDataProvider: 'Registry of external information providers and capabilities.',
  ExternalProviderCredential: 'Encrypted provider credential metadata; never plaintext secrets.',
  VehicleExternalQuery: 'Auditable, rate-limited vehicle information queries.',
  VehicleExternalRecord: 'Normalized records returned or documented by a provider.',
  VehicleLegalRecord: 'Vehicle legal-status and encumbrance observations.',
  VehicleTaxRecord: 'Vehicle fiscal or tax observations.',
  VehicleInsuranceRecord: 'Vehicle insurance/marchamo observations.',
  VehicleInspectionRecord: 'Vehicle technical-inspection observations.',
  VehicleTrafficRecord: 'Traffic/infraction observations.',
  VehicleRegistryRecord: 'Vehicle registration observations.',
  ExternalVerificationLog: 'Minimized actor and outcome audit for external checks.',
  VehiclePassport: 'Revocable, expiring, explicitly scoped public vehicle snapshots.',
  VehicleStudy: 'Vehicle information study, provider mode, and provenance.',
  VehicleStudySection: 'Versioned study sections and normalized result snapshots.',
  VehicleStudySource: 'Source references and observations attached to a study.',
  VehicleStudyShare: 'Section-level permissions associated with a shared passport.',
  VehicleVerificationCertificate: 'Reviewable vehicle-history verification certificates.',
  AuditLog: 'Security and business audit events.',
  Notification: 'In-app notifications addressed to a user.',
  KnowledgeDocument: 'Authorized source document metadata for retrieval and citations.',
  DocumentChunk: 'Ordered, hashed text fragments indexed for retrieval.',
  DocumentEmbedding: 'Optional vector representation associated with a document chunk.',
  AIConversation: 'User-scoped assistant conversations.',
  AIMessage: 'User and assistant conversation messages.',
  AIQueryLog: 'Minimized provider/query execution metadata and hashes.',
  AIResponseSource: 'Source references supporting a generated response.',
  DecisionRecord: 'Decision-support output with provenance and human-review state.',
  AIModelRegistry: 'Approved model/provider metadata, version declaration, and limits.',
  AIDecisionLog: 'Minimized append-only AI decision execution metadata.',
  VehicleTriageEvaluation: 'Vehicle triage output and review status.',
  AIHumanReview: 'Independent human review of an AI decision log.',
  RiskRegistry: 'Governance and security risks with owners and treatment.',
  DataInventory: 'Data-asset categories, access, recipients, and safeguards.',
  GovernancePolicy: 'Versioned internal AI and data-governance policies.',
  VehicleCatalogSource: 'Vehicle-catalog source provenance and reuse permissions.',
  VehicleCatalogBrand: 'Normalized vehicle brands with source and review status.',
  VehicleCatalogModel: 'Vehicle models and market/source metadata.',
  VehicleGeneration: 'Vehicle generations linked to catalog models.',
  VehicleModelYear: 'Model-year records and provenance.',
  VehicleTrim: 'Vehicle trim, fuel, body, and year relationships.',
  VehicleBodyType: 'Vehicle body-type reference values.',
  VehicleFuelType: 'Vehicle fuel-type reference values.',
  VehicleSpecification: 'Typed specifications linked to a catalog trim or model year.',
  VehicleImage: 'Licensed catalog image references and usage status.',
  VehicleBrandAlias: 'Normalized alternate brand names from sources.',
  VehicleModelAlias: 'Normalized alternate model names from sources.',
  VehicleCatalogImport: 'Auditable catalog-import validation and result counts.'
};

const models = parseBlocks('model').map(({ name, body }) => {
  const lines = body.split(/\r?\n/).map(cleanLine).map((line) => line.trim()).filter(Boolean);
  const fields = [];
  const modelAttributes = [];
  const relations = [];
  for (const line of lines) {
    if (line.startsWith('@@')) { modelAttributes.push(line); continue; }
    if (line.startsWith('@') || line.startsWith('///')) continue;
    const parsed = line.match(/^(\w+)\s+(\w+)(\[\])?(\?)?\s*(.*)$/);
    if (!parsed) continue;
    const [, fieldName, type, list = '', optional = '', rest] = parsed;
    const relation = readAttribute(rest, 'relation');
    const field = {
      name: fieldName,
      type,
      list: Boolean(list),
      optional: Boolean(optional),
      rest,
      map: attributeValue(readAttribute(rest, 'map')).replace(/^"|"$/g, ''),
      native: rest.match(/@db\.\w+(?:\([^)]*\))?/)?.[0] ?? '',
      default: readAttribute(rest, 'default'),
      id: /@id(?:\s|\(|$)/.test(rest),
      unique: /@unique(?:\s|\(|$)/.test(rest),
      relation
    };
    fields.push(field);
    if (relation) {
      const relationArgs = attributeValue(relation);
      const fkFields = relationArgs.match(/\bfields:\s*\[([^\]]*)\]/)?.[1]?.split(',').map((value) => value.trim()).filter(Boolean) ?? [];
      const references = relationArgs.match(/\breferences:\s*\[([^\]]*)\]/)?.[1]?.split(',').map((value) => value.trim()).filter(Boolean) ?? [];
      if (fkFields.length && references.length) relations.push({ field: fieldName, target: type, fkFields, references, optional: Boolean(optional) });
    }
  }
  const tableMap = modelAttributes.find((line) => line.startsWith('@@map('));
  const table = tableMap?.match(/^@@map\("([^"]+)"\)/)?.[1] || name;
  return { name, table, fields, modelAttributes, relations, purpose: purpose[name] ?? `Stores ${name.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()} records.` };
});

const enums = parseBlocks('enum').map(({ name, body }) => ({
  name,
  values: body.split(/\r?\n/).map(cleanLine).map((line) => line.trim()).filter((line) => line && !line.startsWith('@@') && !line.startsWith('///')).map((line) => line.split(/\s+/)[0])
}));

const migrations = (await readdir(migrationsPath, { withFileTypes: true }))
  .filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
const migrationSql = [];
for (const name of migrations) {
  const path = join(migrationsPath, name, 'migration.sql');
  let sql;
  try { sql = await readFile(path, 'utf8'); }
  catch { throw new Error(`Migration is missing migration.sql: ${name}`); }
  if (!sql.trim()) throw new Error(`Migration SQL is empty: ${name}`);
  migrationSql.push(sql);
}
const createdTables = new Set(migrationSql.flatMap((sql) => [...sql.matchAll(/CREATE\s+TABLE\s+"([^"]+)"/gi)].map((match) => match[1])));
const missingTables = models.map((model) => model.table).filter((table) => !createdTables.has(table));
const createdEnums = new Set(migrationSql.flatMap((sql) => [...sql.matchAll(/CREATE\s+TYPE\s+"([^"]+)"\s+AS\s+ENUM/gi)].map((match) => match[1])));
const missingEnums = enums.map((item) => item.name).filter((name) => !createdEnums.has(name));
const lock = await readFile(join(migrationsPath, 'migration_lock.toml'), 'utf8');
if (!lock.includes('provider = "postgresql"')) throw new Error('Migration lock does not identify PostgreSQL.');

const escapeCell = (value) => String(value ?? '').replaceAll('|', '\\|').replaceAll('\n', ' ');
const renderField = (model, field) => {
  const physicalName = field.map || field.name;
  const scalar = !field.relation && !models.some((candidate) => candidate.name === field.type);
  const enumType = enums.some((item) => item.name === field.type);
  const constraints = [];
  if (field.id) constraints.push('PK');
  if (field.unique) constraints.push('UNIQUE');
  for (const attribute of model.modelAttributes) {
    const groupedFields = attribute.match(/^@@(id|unique)\(\[([^\]]+)\]/);
    if (groupedFields?.[2].split(',').some((value) => value.trim().split('(')[0] === field.name)) constraints.push(groupedFields[1] === 'id' ? 'PK' : 'UNIQUE');
  }
  for (const relation of model.relations.filter((item) => item.fkFields.includes(field.name))) constraints.push(`FK → ${relation.target}(${relation.references.join(', ')})`);
  const native = field.native ? `; ${field.native}` : '';
  return `| \`${escapeCell(physicalName)}\` | \`${field.type}${field.list ? '[]' : ''}${field.optional ? '?' : ''}\`${native} | ${field.optional ? 'No' : 'Sí'} | \`${escapeCell(attributeValue(field.default)) || '—'}\` | ${constraints.join(', ') || '—'} |`;
};

const dataDictionary = [
  '# ENGRAIN — diccionario de datos generado desde Prisma',
  '',
  '> Generado automáticamente desde `backend/prisma/schema.prisma`. No editar este archivo a mano; ejecutar `node scripts/generate-database-reference.mjs` después de cambios de esquema.',
  '',
  `Fecha de generación: ${new Date().toISOString().slice(0, 10)} · Modelos: ${models.length} · Enums: ${enums.length} · Migraciones encontradas: ${migrations.length}.`,
  '',
  'El tipo enum se indica por su nombre Prisma y `?` significa que la columna admite NULL. Los campos de relación no son columnas físicas; sus FKs aparecen en el campo escalar correspondiente. Los índices compuestos y restricciones de tabla se listan al final de cada entidad.',
  '',
  '## Modelos y columnas',
  ''
];
for (const model of models) {
  dataDictionary.push(`### \`${model.table}\` — \`${model.name}\``, '', model.purpose, '', '| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |', '| --- | --- | --- | --- | --- |');
  for (const field of model.fields.filter((item) => !item.relation && !models.some((candidate) => candidate.name === item.type))) dataDictionary.push(renderField(model, field));
  dataDictionary.push('', '**Relaciones e índices:**');
  if (!model.relations.length && !model.modelAttributes.length && !model.fields.some((field) => field.id || field.unique)) dataDictionary.push('- Sin relaciones/indexación declaradas en Prisma.');
  for (const relation of model.relations) dataDictionary.push(`- \`${relation.field}\` → \`${relation.target}\` mediante \`${relation.fkFields.join(', ')}\` → \`${relation.references.join(', ')}\`${relation.optional ? ' (opcional)' : ' (obligatoria)'}.`);
  for (const field of model.fields.filter((item) => item.id || item.unique)) dataDictionary.push(`- Restricción de campo: \`${field.name}\` ${field.id ? 'PRIMARY KEY' : 'UNIQUE'}.`);
  for (const attribute of model.modelAttributes) if (/^@@(id|unique|index|fulltext)\(/.test(attribute)) dataDictionary.push(`- \`${attribute}\``);
  dataDictionary.push('');
}
dataDictionary.push('## Enums', '');
for (const item of enums) dataDictionary.push(`- \`${item.name}\`: ${item.values.map((value) => `\`${value}\``).join(', ')}`);
dataDictionary.push('', '## Lectura de normalización y excepciones', '',
  '- Las entidades transaccionales y sus catálogos usan PK/FK relacionales y restricciones únicas; roles globales y membresías por organización se separan para distinguir autorización global y tenant.',
  '- JSON se reserva principalmente para snapshots versionados, payloads externos opacos, resultados de evaluación y metadatos de auditoría. No sustituye columnas de identidad ni relaciones que se consultan como dominio relacional.',
  '- Las relaciones polimórficas documentadas con pares de tipo/ID (por ejemplo, `VehicleStudySource`) no tienen FK declarativa a todos sus posibles destinos; el servicio valida los tipos/IDs permitidos. Es una excepción explícita a integridad referencial plena.',
  '- Reglas como un solo propietario actual y el XOR de destinatario en `VehicleAccessGrant` requieren invariantes de servicio y transacciones. El diagrama y la base no sustituyen esas reglas.',
  '- La evaluación 3FN se limita al diseño visible en Prisma y migraciones; no demuestra ausencia de anomalías en datos reales. Los snapshots y payloads históricos son deliberados y no se descomponen porque preservan el resultado/procedencia de una consulta en el tiempo.',
  '',
  '## Comprobación estática de migraciones', '',
  `- Migraciones ordenadas y con SQL: ${migrations.length}.`,
  `- Tablas declaradas en Prisma: ${models.length}; tablas creadas en la cadena versionada: ${createdTables.size}.`,
  `- Enums declarados en Prisma: ${enums.length}; enums creados por la cadena versionada: ${createdEnums.size}.`,
  `- Tablas sin sentencia CREATE TABLE detectada: ${missingTables.length ? missingTables.join(', ') : 'ninguna'}.`,
  `- Enums sin sentencia CREATE TYPE detectada: ${missingEnums.length ? missingEnums.join(', ') : 'ninguno'}.`,
  '- Esta comprobación estática no sustituye reproducir todas las migraciones en una instancia PostgreSQL aislada ni comparar el catálogo real de Supabase.'
);

const mermaid = ['# ENGRAIN — ER físico de Prisma', '', '> Generado desde `backend/prisma/schema.prisma`. El diagrama lógico aprobado de `docs/DATABASE.md` se conserva sin cambios; este ER complementa el modelo físico actual.', '', '```mermaid', 'erDiagram'];
for (const model of models) {
  const compositePrimaryKeyFields = model.modelAttributes
    .filter((line) => line.startsWith('@@id('))
    .flatMap((line) => line.match(/^@@id\(\[([^\]]+)\]/)?.[1].split(',').map((value) => value.trim().split('(')[0]) ?? []);
  const keyFields = model.fields.filter((field) => field.id || compositePrimaryKeyFields.includes(field.name) || model.relations.some((relation) => relation.fkFields.includes(field.name)));
  mermaid.push(`  ${model.table} {`);
  for (const field of keyFields) {
    const tags = [field.id || compositePrimaryKeyFields.includes(field.name) ? 'PK' : '', model.relations.some((relation) => relation.fkFields.includes(field.name)) ? 'FK' : ''].filter(Boolean).join(',');
    mermaid.push(`    ${field.type}${field.optional ? '_nullable' : ''} ${field.map || field.name} "${tags}"`);
  }
  mermaid.push('  }');
}
const seenRelations = new Set();
for (const model of models) for (const relation of model.relations) {
  if (!models.some((item) => item.name === relation.target)) continue;
  const target = models.find((item) => item.name === relation.target);
  const uniqueFk = relation.fkFields.some((fieldName) => model.fields.some((field) => field.name === fieldName && field.unique)) || model.modelAttributes.some((line) => line.startsWith('@@unique(') && relation.fkFields.every((field) => line.includes(field)));
  const key = [model.table, target.table, relation.fkFields.join(',')].join('|');
  if (seenRelations.has(key)) continue;
  seenRelations.add(key);
  const left = relation.optional ? 'o|' : '||';
  const right = uniqueFk ? 'o|' : 'o{';
  mermaid.push(`  ${target.table} ${left}--${right} ${model.table} : "${relation.fkFields.join(', ')}"`);
}
mermaid.push('```', '', '## Diferencias con el diagrama lógico aprobado', '',
  '- `docs/DATABASE.md` conserva el diagrama lógico originalmente aprobado, centrado en cuenta/organización/vehículo y relaciones principales.',
  '- Este diagrama generado añade tablas físicas incorporadas después: gobernanza/privacidad, auditoría, IA/RAG/triage, fuentes externas, historial y catálogo normalizado.',
  '- Se omiten atributos no clave para que el ER se mantenga legible; el diccionario generado enumera todas las columnas, defaults, nullabilidad, relaciones e índices de Prisma.',
  '- Referencias polimórficas de tipo/ID no aparecen como relaciones FK en el ER. Las relaciones de acceso con destinatario XOR tampoco expresan la regla de dominio completa.');

const migrationReport = [
  '# ENGRAIN — coherencia del historial de migraciones', '',
  '> Reporte generado desde Prisma y `backend/prisma/migrations`. La comprobación no conecta a Supabase.', '',
  `- Provider lock: PostgreSQL.`,
  `- Migraciones: ${migrations.length}; directorios sin SQL vacío o faltante: 0.`,
  `- Tablas Prisma: ${models.length}; ausentes en CREATE TABLE del historial: ${missingTables.length}.`,
  `- Enums Prisma: ${enums.length}; ausentes en CREATE TYPE del historial: ${missingEnums.length}${missingEnums.length ? ` (${missingEnums.join(', ')})` : ''}.`, '',
  '## Limitación de verificación', '',
  'No se encontró un servicio PostgreSQL local activo para replay de la cadena. No se conectó, modificó ni restauró la base de Supabase. Antes de dar por reproducible el bootstrap debe levantarse una base aislada vacía, ejecutar `prisma migrate deploy`, `prisma generate`, ejecutar el seed bajo su guard local y correr pruebas relacionales. La ejecución de `migrate reset` en Supabase está prohibida.', '',
  'El seed existente se limita ahora a `localhost` y bases `engrain_dev`, `engrain_test` o `engrain_demo`; requiere `ENGRAIN_ALLOW_DEMO_SEED=true` y `ENGRAIN_DEMO_SEED_PASSWORD` sintética. El cliente se importa desde el output Prisma del proyecto y usa `PrismaPg`.'
];

await writeFile(join(docsPath, 'ER_PRISMA.md'), `${mermaid.join('\n')}\n`, 'utf8');
await writeFile(join(docsPath, 'DATA_DICTIONARY.md'), `${dataDictionary.join('\n')}\n`, 'utf8');
await writeFile(join(docsPath, 'MIGRATION_AUDIT.md'), `${migrationReport.join('\n')}\n`, 'utf8');
console.info(JSON.stringify({ models: models.length, enums: enums.length, migrations: migrations.length, missingTables: missingTables.length, missingEnums: missingEnums.length }));
