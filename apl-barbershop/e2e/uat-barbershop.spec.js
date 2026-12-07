import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { URL } from 'node:url'

const runId = Date.now().toString().slice(-8)
const customerName = `Cliente UAT ${runId}`
const customerPhone = `119${runId}`
const serviceName = 'Corte tradicional'
const productName = `Produto UAT ${runId}`
const evidenceDir = path.resolve('..', 'evidencias-uat', 'automatizados')
const userEmail = process.env.UAT_USER_EMAIL || 'admin_app@barbershop.test'
const userPassword = process.env.UAT_USER_PASSWORD || 'senha123'

function nextBusinessDay() {
  const date = new Date()
  date.setDate(date.getDate() + 1)
  while (date.getDay() === 0 || date.getDay() === 6) {
    date.setDate(date.getDate() + 1)
  }
  return date.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
}

const appointmentDate = nextBusinessDay()
let appointmentTime

async function signIn(page) {
  await page.goto('/')
  if (new URL(page.url()).pathname !== '/login') return

  await page.getByLabel('E-mail').fill(userEmail)
  await page.getByLabel('Senha').fill(userPassword)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('heading', { name: /^(Bom dia|Boa tarde|Boa noite),/ })).toBeVisible()
}

async function saveEvidence(page, filename) {
  fs.mkdirSync(evidenceDir, { recursive: true })
  await page.screenshot({ path: path.join(evidenceDir, filename), fullPage: true })
}

test.describe.serial('UAT - fluxos principais da barbearia', () => {
  test('CT-001 - cadastrar um cliente', async ({ page }) => {
    await signIn(page)
    await page.getByRole('link', { name: 'Clientes', exact: true }).click()
    await page.getByRole('button', { name: 'Novo cliente' }).click()

    await page.getByLabel('Apelido (opcional)').fill('UAT')
    await page.getByLabel('Telefone').fill(customerPhone)
    await page.getByLabel('Data de nascimento (opcional)').fill('1990-01-15')
    const nameField = page.getByLabel('Nome')
    await nameField.fill(customerName)
    await expect(nameField).toHaveValue(customerName)
    await page.getByRole('button', { name: 'Salvar cliente' }).click()

    await expect(page).toHaveURL(/\/clientes$/)
    await page.getByRole('searchbox', { name: 'Buscar por nome ou telefone' }).fill(customerName)
    await expect(page.getByRole('button', { name: customerName, exact: true })).toBeVisible()
    await expect(page.getByRole('cell', { name: customerPhone })).toBeVisible()
    await saveEvidence(page, 'CT-001-cadastro-cliente-automatizado.png')
  })

  test('CT-002 - cadastrar um agendamento', async ({ page }) => {
    await signIn(page)
    await page.getByRole('banner').getByRole('button', { name: 'Novo agendamento' }).click()

    const clientField = page.getByRole('combobox', { name: 'Cliente *' })
    await clientField.fill(customerName)
    await page.getByRole('option', { name: new RegExp(customerName) }).click()
    await page.getByRole('button', { name: new RegExp(`^${serviceName}`) }).click()
    await page.getByLabel('Data *').fill(appointmentDate)

    const timeField = page.getByLabel('Horário *')
    await expect(timeField).toBeEnabled()
    const availableTimes = await timeField.locator('option:not([disabled])').evaluateAll((options) =>
      options.map((option) => option.value).filter(Boolean),
    )
    expect(availableTimes.length).toBeGreaterThan(0)
    appointmentTime = availableTimes[0]
    await timeField.selectOption(appointmentTime)
    await page.getByRole('button', { name: 'Salvar agendamento' }).click()

    await expect(page).toHaveURL(new RegExp(`/agenda\\?vista=dia&data=${appointmentDate}`))
    await expect(page.getByRole('button', { name: new RegExp(customerName) })).toBeVisible()
    await expect(page.getByText('Agendado', { exact: true })).toBeVisible()
    await saveEvidence(page, 'CT-002-cadastro-agendamento-automatizado.png')
  })

  test('CT-003 - consultar a agenda', async ({ page }) => {
    await signIn(page)
    await page.getByRole('link', { name: 'Agenda', exact: true }).click()

    const target = new Date(`${appointmentDate}T12:00:00`)
    const today = new Date()
    today.setHours(12, 0, 0, 0)
    const daysAhead = Math.round((target - today) / 86_400_000)
    for (let day = 0; day < daysAhead; day += 1) {
      await page.getByRole('button', { name: 'Próximo dia' }).click()
    }

    await expect(page).toHaveURL(new RegExp(`data=${appointmentDate}`))
    const appointment = page.getByRole('button', { name: new RegExp(customerName) })
    await expect(appointment).toContainText(serviceName)
    await expect(appointment).toContainText('Agendado')
    await expect(appointment).toContainText('30 min')
    await expect(page.getByText(appointmentTime, { exact: true }).first()).toBeVisible()
    await saveEvidence(page, 'CT-003-consulta-agenda-automatizado.png')
  })

  test('CT-004 - cadastrar um produto', async ({ page }) => {
    await signIn(page)
    await page.getByRole('link', { name: 'Serviços', exact: true }).click()
    await page.getByRole('banner').getByRole('button', { name: 'Novo serviço' }).click()

    const dialog = page.getByRole('dialog', { name: 'Novo serviço' })
    await dialog.getByLabel('Preço (R$)').fill('79,90')
    await dialog.getByLabel('Duração (min)').fill('45')
    await dialog.getByLabel('Nome do serviço').fill(productName)
    await dialog.getByRole('button', { name: 'Salvar serviço' }).click()

    await expect(dialog).toBeHidden()
    const product = page.getByRole('listitem').filter({
      has: page.getByRole('heading', { name: productName }),
    })
    await expect(product).toContainText('45 min · R$ 79,90')
    await expect(product.getByRole('button', { name: `Editar ${productName}` })).toBeVisible()
    await saveEvidence(page, 'CT-004-cadastro-produto-automatizado.png')
  })
})
