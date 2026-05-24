"use server"

export async function sendTelegramNotification(listing: {
  title: string
  price: string
  location: string
  type: string
}) {
  const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN
  const CHAT_ID = process.env.TELEGRAM_CHAT_ID

  // If environment variables are missing, log it securely on the server
  if (!BOT_TOKEN || !CHAT_ID) {
    console.warn("Telegram environment variables are missing. Skipping notification.")
    return { success: false, error: "Telegram config missing" }
  }

  // Craft a clean, readable message for your Telegram Channel/Chat
  const message = `
🚀 *New Listing Posted on Dubai Room Finder!*

🏢 *Title:* ${listing.title}
💰 *Price:* AED ${listing.price}/month
📍 *Location:* ${listing.location}
🏷️ *Type:* ${listing.type.toUpperCase()}

Check it out on the site!
`

  try {
    const url = `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`
    
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        chat_id: CHAT_ID,
        text: message,
        parse_mode: "Markdown", // Enables the bold formatting
      }),
    })

    if (!response.ok) {
      const errorData = await response.json()
      console.error("Telegram API Error:", errorData)
      return { success: false, error: "Failed to send Telegram message" }
    }

    return { success: true }
  } catch (error) {
    console.error("Failed to trigger Server Action:", error)
    return { success: false, error: "Internal server error" }
  }
}