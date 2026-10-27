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
})
