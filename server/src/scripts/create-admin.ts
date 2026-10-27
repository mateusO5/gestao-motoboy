import { randomUUID } from 'node:crypto'
import { createInterface } from 'node:readline/promises'
import { stdin, stdout } from 'node:process'
import { fileURLToPath } from 'node:url'

import { loadConfig } from '../config.js'
import { createDatabasePool } from '../db/pool.js'
import { hashPassword } from '../security/password.js'

async function askSecret(prompt: string) {
  if (!stdin.isTTY || !stdout.isTTY) {
    throw new Error('Admin creation requires an interactive terminal.')
  }

  stdout.write(prompt)
  stdin.setRawMode(true)
  stdin.resume()

  return new Promise<string>((resolve, reject) => {
    let value = ''

    const finish = (error?: Error) => {
      stdin.off('data', onData)
      stdin.setRawMode(false)
      stdin.pause()
      if (error) {
        reject(error)
      } else {
        resolve(value)
      }
    }

    const onData = (chunk: Buffer) => {
      for (const character of chunk.toString()) {
        if (character === '\u0003') {
          finish(new Error('Admin creation cancelled.'))
          return
        }
        if (character === '\r' || character === '\n') {
          stdout.write('\n')
          finish()
          return
        }
        if (character === '\u007f' || character === '\b') {
          value = value.slice(0, -1)
          continue
        }
        value += character
      }
    }

    stdin.on('data', onData)
  })
}

async function main() {
  const terminal = createInterface({ input: stdin, output: stdout })
  let login = ''

  try {
    login = (await terminal.question('Admin login: ')).trim()
  } finally {
    terminal.close()
  }

  if (login.length < 3 || login.length > 100) {
    throw new Error('Admin login must contain between 3 and 100 characters.')
  }

  const password = await askSecret('Admin password (12+ characters): ')
  const confirmation = await askSecret('Confirm password: ')
  if (password.length < 12 || password.length > 256 || password !== confirmation) {
    throw new Error('Password must contain 12–256 characters and both entries must match.')
  }

  const config = loadConfig()
  const pool = createDatabasePool(config.database)

  try {
    const passwordHash = await hashPassword(password)
    const timestamp = new Date().toISOString().slice(0, 23).replace('T', ' ')
    await pool.execute(
      `INSERT INTO admins (id, login, password_hash, active, created_at, updated_at)
       VALUES (?, ?, ?, TRUE, ?, ?)`,
      [randomUUID(), login, passwordHash, timestamp, timestamp],
    )
    console.info(`Admin "${login}" created.`)
  } finally {
    await pool.end()
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error: unknown) => {
    console.error('Admin provisioning failed.', error)
    process.exitCode = 1
  })
}
