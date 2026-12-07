import { test, expect } from '@playwright/test'
import { entrar, login } from './apoio.js'
test('Deve realizar login válido', async ({ page }) => { await entrar(page) })
test('Deve rejeitar senha inválida', async ({ page }) => {
  await login(page, 'senha-incorreta-e2e')
  await expect(page.getByText(/email ou senha inválidos|e-mail ou senha inválidos/i)).toBeVisible()
  await expect(page).toHaveURL(/\/login$/)
})
test('Deve realizar logout', async ({ page }) => {
  await entrar(page)
  await page.getByRole('button', { name: 'Menu da conta' }).click()
  await page.getByRole('menuitem', { name: 'Sair' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await page.goto('/clientes')
  await expect(page).toHaveURL(/\/login$/)
})
test('Deve validar campos obrigatórios do login', async ({ page }) => {
  await page.goto('/login')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByText('Informe o e-mail.')).toBeVisible()
  await expect(page.getByText('Informe a senha.')).toBeVisible()
})
test('Deve validar e-mail na recuperação de senha', async ({ page }) => {
  await page.goto('/login')
  await page.getByRole('link', { name: 'Recupere seu acesso' }).click()
  await expect(page).toHaveURL(/\/recuperar-senha$/)
  await page.getByLabel('E-mail').fill('email-invalido')
  await page.getByRole('button', { name: 'Enviar nova senha' }).click()
  await expect(page.getByText('Informe um e-mail válido.')).toBeVisible()
})
