import { test, expect } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/')

  if (new URL(page.url()).pathname === '/login') {
    await page.getByLabel('E-mail').fill(
      process.env.UAT_USER_EMAIL || 'admin_app@barbershop.test'
    )
    await page.getByLabel('Senha').fill(
      process.env.UAT_USER_PASSWORD || 'senha123'
    )
    await page.getByRole('button', { name: 'Entrar' }).click()
  }

  await page.getByRole('link', {
    name: 'Serviços', exact: true
  }).click()
})

async function cadastrarServico(page) {
  const nome = `Serviço E2E ${Date.now()}`

  await page.getByRole('banner').getByRole('button', {
    name: 'Novo serviço'
  }).click()

  const dialog = page.getByRole('dialog', { name: 'Novo serviço' })

  await dialog.getByLabel('Nome do serviço').fill(nome)
  await dialog.getByLabel('Preço (R$)').fill('50,00')
  await dialog.getByLabel('Duração (min)').fill('30')
  await dialog.getByRole('button', { name: 'Salvar serviço' }).click()

  await expect(dialog).toBeHidden()

  return nome
}

function buscarServico(page, nome) {
  return page.getByRole('listitem').filter({
    has: page.getByRole('heading', { name: nome, exact: true })
  })
}

test('Deve cadastrar um serviço', async ({ page }) => {
  const nome = await cadastrarServico(page)
  const servico = buscarServico(page, nome)

  await expect(servico).toBeVisible()
  await expect(servico).toContainText('30 min')
  await expect(servico).toContainText('50,00')
})

test('Deve editar um serviço', async ({ page }) => {
  const nome = await cadastrarServico(page)
  const novoNome = `${nome} Editado`

  await page.getByRole('button', {
    name: `Editar ${nome}`
  }).click()

  const dialog = page.getByRole('dialog', { name: 'Editar serviço' })

  await dialog.getByLabel('Nome do serviço').fill(novoNome)
  await dialog.getByLabel('Preço (R$)').fill('80,00')
  await dialog.getByLabel('Duração (min)').fill('45')
  await dialog.getByRole('button', { name: 'Salvar serviço' }).click()

  await expect(dialog).toBeHidden()

  const servico = buscarServico(page, novoNome)

  await expect(servico).toBeVisible()
  await expect(servico).toContainText('45 min')
  await expect(servico).toContainText('80,00')
})

test('Deve desativar um serviço', async ({ page }) => {
  const nome = await cadastrarServico(page)

  await page.getByRole('button', {
    name: `Desativar ${nome}`
  }).click()

  await page.getByRole('dialog').getByRole('button', {
    name: 'Desativar serviço'
  }).click()

  await expect(buscarServico(page, nome)).toHaveCount(0)
})

test('Deve validar campos obrigatórios', async ({ page }) => {
  await page.getByRole('banner').getByRole('button', {
    name: 'Novo serviço'
  }).click()

  const dialog = page.getByRole('dialog', { name: 'Novo serviço' })

  await dialog.getByLabel('Nome do serviço').fill('')
  await dialog.getByLabel('Preço (R$)').fill('0')
  await dialog.getByLabel('Duração (min)').fill('0')

  await dialog.getByRole('button', { name: 'Salvar serviço' }).click()

  await expect(dialog.getByText('Informe o nome.')).toBeVisible()
  await expect(dialog.getByText('O preço deve ser maior que zero.')).toBeVisible()
  await expect(dialog.getByText('Informe a duração em minutos.')).toBeVisible()
})