import { test, expect } from '@playwright/test'
import { entrar, criarAgendamento, abrirFormulario, escolherHorario, cartao, concluirPendente, dataFutura } from './apoio.js'
test.beforeEach(async ({ page }) => { await entrar(page) })
test('Deve cadastrar um agendamento', async ({ page }) => {
  const { nome } = await criarAgendamento(page)
  await expect(cartao(page, nome)).toContainText('Agendado')
})
test('Deve consultar a agenda', async ({ page }) => {
  const { nome, data, hora } = await criarAgendamento(page)
  await page.goto(`/agenda?vista=dia&data=${data}`)
  await expect(cartao(page, nome)).toContainText('Serviço E2E')
  await expect(page.getByText(hora, { exact: true }).first()).toBeVisible()
})
test('Deve remarcar um atendimento', async ({ page }) => {
  const { nome, data, hora } = await criarAgendamento(page, dataFutura(15))
  await cartao(page, nome).click()
  await page.getByRole('button', { name: 'Remarcar' }).click()
  const novaHora = await escolherHorario(page, hora)
  await page.getByRole('button', { name: 'Salvar agendamento' }).click()
  await cartao(page, nome).click()
  await expect(
  page.locator('main p').filter({
    hasText: new RegExp(`às ${novaHora}`)
  })
).toBeVisible()
})
test('Deve cancelar um agendamento', async ({ page }) => {
  const { nome, data } = await criarAgendamento(page, dataFutura(20))
  await cartao(page, nome).click()
  await page.getByRole('button', { name: 'Cancelar agendamento' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Cancelar agendamento' }).click()
  await expect(page).toHaveURL(/\/agenda\?/)
  await expect(cartao(page, nome)).toHaveCount(0)
})
test('Deve concluir um atendimento', async ({ page }) => {
  const { nome } = await criarAgendamento(page)
  await concluirPendente(page, nome)
  await expect(cartao(page, nome)).toContainText('Pendente')
})
test('Deve impedir seleção de horário ocupado', async ({ page }) => {
  const { nome, data, hora } = await criarAgendamento(page)
  await abrirFormulario(page, nome, data)
  await expect(page.getByLabel('Horário *').locator(`option[value="${hora}"]`)).toBeDisabled()
})
test('Deve bloquear um horário', async ({ page }) => {
  const data = dataFutura(30)
  const motivo = `Bloqueio E2E ${Date.now()}`
  await page.goto(`/agenda?vista=dia&data=${data}`)
  const livre = page.getByRole('button', { name: /^Livre às/ }).first()
  await expect(livre).toBeVisible()
  const inicio = (await livre.getAttribute('aria-label')).match(/\d{2}:\d{2}/)[0]
  const [h,m] = inicio.split(':').map(Number)
  const minutos = h*60+m+30
  const fim = `${String(Math.floor(minutos/60)).padStart(2,'0')}:${String(minutos%60).padStart(2,'0')}`
  await page.getByRole('button', { name: 'Mais opções da agenda' }).click()
  await page.getByRole('menuitem', { name: 'Bloquear horário' }).click()
  const dialog = page.getByRole('dialog', { name: 'Bloquear horário' })
  await dialog.getByLabel('Data').fill(data)
  await dialog.getByLabel('Início').fill(inicio)
  await dialog.getByLabel('Fim').fill(fim)
  await dialog.getByLabel('Motivo (opcional)').fill(motivo)
  await dialog.getByRole('button', { name: 'Bloquear', exact: true }).click()
  await expect(page.getByText(`Bloqueado · ${motivo}`).first()).toBeVisible()
})
