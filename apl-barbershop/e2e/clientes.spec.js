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
    name: 'Clientes', exact: true
  }).click()
})

async function cadastrarCliente(page) {
  const id = Date.now().toString().slice(-8)
  const nome = `Cliente E2E ${id}`
  const telefone = `119${id}`

  await page.getByRole('button', {
    name: 'Novo cliente'
  }).click()

  await expect(page).toHaveURL(/\/clientes\/novo$/)

  await page.getByLabel('Apelido (opcional)').fill('E2E')
  await page.getByLabel('Telefone').fill(telefone)
  await page.getByLabel('Data de nascimento (opcional)').fill('1990-01-15')

  const campoNome = page.getByLabel('Nome')

  await campoNome.fill(nome)
  await expect(campoNome).toHaveValue(nome)

  await page.getByRole('button', {
    name: 'Salvar cliente'
  }).click()

  await expect(page).toHaveURL(/\/clientes$/)

  return nome
}

async function pesquisarCliente(page, nome) {
  await page.getByRole('searchbox', {
    name: 'Buscar por nome ou telefone'
  }).fill(nome)

  return page.getByRole('button', { name: nome, exact: true })
}

test('Deve cadastrar um cliente', async ({ page }) => {
  const nome = await cadastrarCliente(page)
  const cliente = await pesquisarCliente(page, nome)

  await expect(cliente).toBeVisible()
})

test('Deve pesquisar um cliente', async ({ page }) => {
  const nome = await cadastrarCliente(page)
  const cliente = await pesquisarCliente(page, nome)

  await expect(cliente).toBeVisible()
  await expect(page.getByText('1 resultado', {
    exact: true
  })).toBeVisible()
})

test('Deve editar um cliente', async ({ page }) => {
  const nome = await cadastrarCliente(page)
  const cliente = await pesquisarCliente(page, nome)
  const novoNome = `${nome} Editado`

  await cliente.click()
  await page.getByLabel('Nome').fill(novoNome)
  await page.getByRole('button', {
    name: 'Salvar cliente'
  }).click()

  await expect(page.getByLabel('Nome')).toHaveValue(novoNome)

  await page.getByRole('link', {
    name: 'Clientes', exact: true
  }).click()

  const clienteEditado = await pesquisarCliente(page, novoNome)

  await expect(clienteEditado).toBeVisible()
})

test('Deve excluir um cliente', async ({ page }) => {
  const nome = await cadastrarCliente(page)
  const cliente = await pesquisarCliente(page, nome)

  await cliente.click()
  await page.getByRole('button', { name: 'Excluir cliente' }).click()

  await page.getByRole('dialog').getByRole('button', {
    name: 'Excluir cliente'
  }).click()

  await expect(page).toHaveURL(/\/clientes$/)

  const clienteExcluido = await pesquisarCliente(page, nome)

  await expect(clienteExcluido).toHaveCount(0)
})

test('Deve validar campos obrigatórios', async ({ page }) => {
  await page.getByRole('button', { name: 'Novo cliente' }).click()
  await page.getByRole('button', { name: 'Salvar cliente' }).click()

  await expect(page.getByText('Informe o nome.')).toBeVisible()
  await expect(page.getByText('Informe o telefone.')).toBeVisible()
})

test('Deve consultar o histórico do cliente', async ({ page }) => {
  const nome = await cadastrarCliente(page)
  const cliente = await pesquisarCliente(page, nome)

  await cliente.click()

  await expect(page.getByRole('heading', {
    name: 'Histórico de atendimentos'
  })).toBeVisible()

  await expect(page.getByText('Nenhum atendimento ainda')).toBeVisible()
})