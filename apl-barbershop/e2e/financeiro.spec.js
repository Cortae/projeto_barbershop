import { test, expect } from '@playwright/test'
import { entrar, criarAgendamento, concluirPendente, cartao } from './apoio.js'

test.beforeEach(async ({ page }) => {
  await entrar(page)
})

async function financeiro(page) {
  await page.getByRole('link', {
    name: 'Financeiro',
    exact: true
  }).click()
}
test('Deve registrar pagamento pendente', async ({ page }) => {
  const { nome, data } = await criarAgendamento(page)

  await concluirPendente(page, nome)

  await page.goto(`/agenda?vista=dia&data=${data}`)

  await cartao(page, nome).click()

  await expect(page.getByRole('heading', {
    name: 'Detalhe do agendamento'
  })).toBeVisible()

  await page.getByRole('button', {
    name: 'Marcar como pago',
    exact: true
  }).click()

  const dialog = page.getByRole('dialog', {
    name: 'Forma de pagamento'
  })

  await dialog.getByRole('button', {
    name: 'PIX',
    exact: true
  }).click()

  await dialog.getByRole('button', {
    name: 'Confirmar pagamento'
  }).click()

  await expect(page.getByText('Pago', {
    exact: true
  })).toBeVisible()

  await page.goto(`/financeiro?periodo=${data.slice(0, 7)}`)

  const item = page.getByRole('link').filter({ hasText: nome })

  await expect(item).toHaveCount(0)
})
test('Deve cadastrar uma despesa', async ({ page }) => {
  await financeiro(page)

  await page.getByRole('button', {
    name: /Despesas/
  }).click()

  await page.getByRole('banner').getByRole('button', {
    name: 'Nova despesa'
  }).click()

  const dialog = page.getByRole('dialog', {
    name: 'Nova despesa'
  })

  const descricao = `Despesa E2E ${Date.now()}`

  await dialog.getByLabel('Descrição').fill(descricao)
  await dialog.getByLabel('Valor (R$)').fill('25,00')

  await dialog.getByLabel('Data').fill(
    new Date().toLocaleDateString('en-CA', {
      timeZone: 'America/Sao_Paulo'
    })
  )

  await dialog.getByRole('button', {
    name: 'Salvar despesa'
  }).click()

  await expect(dialog).toBeHidden()

  await expect(page.getByText(descricao, {
    exact: true
  })).toBeVisible()
})
test('Deve consultar informações financeiras', async ({ page }) => {
  await financeiro(page)

  for (const texto of [
    'Receita bruta',
    'Receita líquida',
    'A receber',
    'Pagamentos pendentes'
  ]) {
    await expect(page.getByText(texto, {
      exact: true
    })).toBeVisible()
  }
})
test('Deve exportar relatório financeiro em PDF', async ({ page }) => {
  await financeiro(page)

  const botao = page.getByRole('button', {
    name: 'Gerar relatório mensal'
  })

  await expect(botao).toBeEnabled()

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    botao.click()
  ])

  expect(download.suggestedFilename()).toMatch(
    /^relatorio-financeiro-\d{4}-\d{2}\.pdf$/
  )

  expect(await download.failure()).toBeNull()
})