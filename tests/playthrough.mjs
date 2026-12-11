export async function passSeam(page) {
  await page.locator('.seam-pad').focus()
  await page.keyboard.down('Space')
  try {
    await page.locator('.oracle-choice').first().waitFor()
  } finally {
    await page.keyboard.up('Space')
  }
}

export async function tuneEcho(page) {
  const pad = page.locator('.harmonic-pad')
  await pad.scrollIntoViewIfNeeded()
  const box = await pad.boundingBox()
  const beacon = pad.locator('circle').first()
  const x = box.x + Number(await beacon.getAttribute('cx')) / 260 * box.width
  const y = box.y + Number(await beacon.getAttribute('cy')) / 200 * box.height
  await page.mouse.move(x, y)
  await page.mouse.down()
  try {
    await page.locator('.fragment').waitFor()
  } finally {
    await page.mouse.up()
  }
}
