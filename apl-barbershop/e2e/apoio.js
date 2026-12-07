import { expect } from '@playwright/test'
export const email = process.env.UAT_USER_EMAIL || 'admin_app@barbershop.test'
export const senha = process.env.UAT_USER_PASSWORD || 'senha123'
export async function login(page, senhaInformada = senha) {
  await page.goto('/login')

  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha').fill(senhaInformada)

  await expect(page.getByLabel('E-mail')).toHaveValue(email)
  await expect(page.getByLabel('Senha')).toHaveValue(senhaInformada)

  await page.getByRole('button', {
    name: 'Entrar'
  }).click()
}
export async function entrar(page) {
  await login(page)

  await expect(page.getByRole('link', {
    name: 'Clientes',
    exact: true
  })).toBeVisible()
}
export function dataFutura(dias = 1) {
  const d = new Date(); d.setDate(d.getDate() + dias)
  while ([0, 6].includes(d.getDay())) d.setDate(d.getDate() + 1)
  return d.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
}
export async function criarCliente(page) {
  const nome = `Cliente E2E ${Date.now()}`
  await page.getByRole('link', { name: 'Clientes', exact: true }).click()
  await page.getByRole('button', { name: 'Novo cliente' }).click()
  await page.getByLabel('Apelido (opcional)').fill('E2E')
  await page.getByLabel('Telefone').fill(`119${Math.floor(10000000 + Math.random()*90000000)}`)
  await page.getByLabel('Data de nascimento (opcional)').fill('1990-01-15')
  await page.getByLabel('Nome').fill(nome)
  await expect(page.getByLabel('Nome')).toHaveValue(nome)
  await page.getByRole('button', { name: 'Salvar cliente' }).click()
  await expect(page).toHaveURL(/\/clientes$/)
  return nome
}
export async function abrirFormulario(page, nome, data) {
  await page.getByRole('link', { name: 'Agenda', exact: true }).click()
  await expect(page).toHaveURL(/\/agenda/)
  await page.getByRole('button', { name: 'Novo agendamento', exact: true }).click()
  await page.getByRole('combobox', { name: 'Cliente *' }).fill(nome)
  await page.getByRole('option', { name: new RegExp(nome) }).click()
  await page.getByRole('group', { name: 'Serviços *' }).getByRole('button').first().click()
  await page.getByLabel('Data *').fill(data)
  await expect(page.getByLabel('Horário *')).toBeEnabled()
}
export async function escolherHorario(page, excluir = '') {
  const campo = page.getByLabel('Horário *')

  let hora

  await expect(async () => {
    await expect(campo).toBeEnabled()

    const horarios = await campo.locator('option').evaluateAll(
      (opts, excluir) => opts
        .filter(o => !o.disabled && o.value && o.value !== excluir)
        .map(o => o.value),
      excluir
    )

    expect(horarios.length).toBeGreaterThan(0)

    hora = horarios[0]

    await campo.selectOption(hora, { timeout: 1500 })

    await expect(campo).toHaveValue(hora)
  }).toPass({ timeout: 15000 })

  return hora
}
export function cartao(page, nome) { return page.getByRole('button', { name: new RegExp(nome) }) }
export async function criarAgendamento(page, data = dataFutura()) {
  const nome = await criarCliente(page)
  await abrirFormulario(page, nome, data)
  const hora = await escolherHorario(page)
  await page.getByRole('button', { name: 'Salvar agendamento' }).click()
  await expect(page).toHaveURL(new RegExp(`/agenda\\?vista=dia&data=${data}`))
  await expect(cartao(page, nome)).toBeVisible()
  return { nome, data, hora }
}
export async function concluirPendente(page, nome) {
  await cartao(page, nome).click()
  await page.getByRole('button', { name: 'Concluir atendimento' }).click()
  const dialog = page.getByRole('dialog', { name: 'Como foi o pagamento?' })
  await dialog.getByRole('radio', { name: 'Pendente' }).click()
  await dialog.getByRole('button', { name: 'Concluir', exact: true }).click()
  await expect(cartao(page, nome)).toContainText('Concluído')
}
