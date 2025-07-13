import { promises as fs } from "fs"
import path from "path"

export async function readJsonFile(filePath: string) {
  try {
    const fullPath = path.join(process.cwd(), filePath)
    const fileContents = await fs.readFile(fullPath, "utf8")
    return JSON.parse(fileContents)
  } catch (error) {
    console.error(`Error reading file ${filePath}:`, error)
    throw error
  }
}

export async function writeJsonFile(filePath: string, data: any) {
  try {
    const fullPath = path.join(process.cwd(), filePath)
    await fs.writeFile(fullPath, JSON.stringify(data, null, 2))
  } catch (error) {
    console.error(`Error writing file ${filePath}:`, error)
    throw error
  }
}
