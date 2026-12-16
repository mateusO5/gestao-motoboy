import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const schemaPath = fileURLToPath(new URL('../../db/migrations/001_initial_schema.sql', import.meta.url))

describe('initial MySQL schema', () => {
  it('declares money in integer cents and protects daily allowance uniqueness', async () => {
    const schema = await readFile(schemaPath, 'utf8')

    expect(schema).toContain('value_cents INT UNSIGNED NOT NULL')
    expect(schema).toContain('UNIQUE KEY uq_daily_allowances_deliverer_date (deliverer_id, business_date)')
    expect(schema).toContain('UNIQUE KEY uq_trip_routes_trip_route (trip_id, route_id)')
    expect(schema).toContain('FOREIGN KEY (deliverer_id) REFERENCES deliverers(id)')
    expect(schema).toContain('route_ids JSON NOT NULL')
  })

  it('makes the initial schema safe for repeated application', async () => {
    const schema = await readFile(schemaPath, 'utf8')
    const tableStatements = schema.match(/CREATE TABLE IF NOT EXISTS/g) ?? []

    expect(tableStatements).toHaveLength(8)
  })

  it('adds shift-specific trips and allowances without rewriting existing records', async () => {
    const migrationPath = fileURLToPath(new URL('../../db/migrations/003_shift_allowances.sql', import.meta.url))
    const migration = await readFile(migrationPath, 'utf8')

    expect(migration).toContain("ADD COLUMN shift ENUM('afternoon', 'night') NULL")
    expect(migration).toContain('ADD COLUMN early_entry BOOLEAN NOT NULL DEFAULT FALSE')
    expect(migration).toContain('uq_daily_allowances_deliverer_date_shift')
    expect(migration).not.toContain('UPDATE trips')
    expect(migration).not.toContain('UPDATE daily_allowances')
  })
})
