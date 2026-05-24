"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger,
  DialogClose
} from "@/components/ui/dialog"
import { supabase } from "@/utils/supabase"
import { sendTelegramNotification } from "./actions"

interface Listing {
  id: string
  title: string
  price: number
  location: string
  description: string
  type: string
  image_url?: string
  user_id?: string
}

export default function Home() {
  const [listings, setListings] = useState<Listing[]>([])
  const [loading, setLoading] = useState(true)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [uploadingImage, setUploadingImage] = useState(false)
  
  // Auth State
  const [user, setUser] = useState<any>(null)
  const [authEmail, setAuthEmail] = useState("")
  const [authPassword, setAuthPassword] = useState("")
  const [isSignUp, setIsSignUp] = useState(false)
  const [authLoading, setAuthLoading] = useState(false)

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedType, setSelectedType] = useState("all")
  const [maxPrice, setMaxPrice] = useState("")

  // Form State
  const [title, setTitle] = useState("")
  const [price, setPrice] = useState("")
  const [location, setLocation] = useState("")
  const [type, setType] = useState("room")
  const [description, setDescription] = useState("")
  const [imageFile, setImageFile] = useState<File | null>(null)

  // Track user auth status dynamically
  useEffect(() => {
    // Check current session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
    })

    // Listen for auth adjustments (login, logout, signup)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })

    return () => subscription.unsubscribe()
  }, [])

  // Fetch filtered data from Supabase
  async function fetchListings() {
    try {
      setLoading(true)
      let query = supabase.from("listings").select("*")

      if (searchQuery.trim() !== "") {
        query = query.or(
          `title.ilike.%${searchQuery}%,location.ilike.%${searchQuery}%,description.ilike.%${searchQuery}%`
        )
      }
      if (selectedType !== "all") {
        query = query.eq("type", selectedType)
      }
      if (maxPrice !== "") {
        query = query.lte("price", parseFloat(maxPrice))
      }

      const { data, error } = await query.order("created_at", { ascending: false })

      if (error) console.error("Error fetching listings:", error)
      else setListings(data || [])
    } catch (err) {
      console.error("Unexpected error:", err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchListings()
  }, [])

  // Handle Authentication (Sign In / Sign Up)
  async function handleAuth(e: React.FormEvent) {
    e.preventDefault()
    setAuthLoading(true)

    try {
      if (isSignUp) {
        const { error } = await supabase.auth.signUp({
          email: authEmail,
          password: authPassword,
        })
        if (error) throw error
        alert("Account created successfully! If email confirmation is turned on, check your inbox.")
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: authEmail,
          password: authPassword,
        })
        if (error) throw error
      }
      
      // Clear auth fields
      setAuthEmail("")
      setAuthPassword("")
    } catch (err: any) {
      alert(err.message)
    } finally {
      setAuthLoading(false)
    }
  }

  // Handle Sign Out
  async function handleSignOut() {
    await supabase.auth.signOut()
    alert("Signed out successfully")
  }

  // Handle Form Submission
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    if (!user) {
      alert("You must be logged in to post a room.")
      return
    }

    if (!title || !price || !location) {
      alert("Please fill out all required fields")
      return
    }

    try {
      let uploadedUrl = ""

      if (imageFile) {
        setUploadingImage(true)
        const fileExt = imageFile.name.split('.').pop()
        const fileName = `${Math.random()}.${fileExt}`
        const filePath = `${fileName}`

        const { error: uploadError } = await supabase.storage
          .from('room-images')
          .upload(filePath, imageFile)

        if (uploadError) throw new Error("Image upload failed: " + uploadError.message)

        const { data: publicUrlData } = supabase.storage
          .from('room-images')
          .getPublicUrl(filePath)

        uploadedUrl = publicUrlData.publicUrl
      }

      // Save listing row and stamp it with the user's ID
      const { error } = await supabase.from("listings").insert([
        {
          title,
          price: parseFloat(price),
          location,
          type,
          description,
          image_url: uploadedUrl || null,
          user_id: user.id // Links listing explicitly to the creator
        },
      ])

      if (error) {
        alert("Error posting room: " + error.message)
      } else {
        await sendTelegramNotification({ title, price, location, type })

        setTitle("")
        setPrice("")
        setLocation("")
        setType("room")
        setDescription("")
        setImageFile(null)
        
        setIsModalOpen(false)
        fetchListings()
      }
    } catch (err: any) {
      alert(err.message || "An unexpected error occurred.")
    } finally {
      setUploadingImage(false)
    }
  }

  return (
    <main className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-4xl mx-auto">

        {/* Top Auth Bar */}
        <div className="flex justify-end items-center gap-2 mb-4 text-sm">
          {user ? (
            <div className="flex items-center gap-3 bg-white px-3 py-1.5 rounded-full border shadow-sm">
              <span className="text-gray-600 font-medium">👤 {user.email}</span>
              <button onClick={handleSignOut} className="text-red-500 hover:underline font-semibold border-l pl-3">
                Sign Out
              </button>
            </div>
          ) : (
            <span className="text-gray-400 italic">Browsing as guest</span>
          )}
        </div>

        {/* Header */}
        <h1 className="text-3xl font-bold text-center mb-2">Dubai Room Finder</h1>
        <p className="text-center text-gray-500 mb-6">Find rooms, beds, and partitions instantly</p>

        {/* Search & Filters Panel */}
        <div className="bg-white p-4 rounded-lg shadow-sm border mb-6 space-y-3">
          <div className="flex gap-2">
            <Input 
              placeholder="Search: e.g. Bur Dubai, Metro, Master Room..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && fetchListings()}
            />
            <Button onClick={fetchListings}>Search</Button>
          </div>
          
          <div className="grid grid-cols-2 gap-2 sm:flex sm:gap-4">
            <div className="flex-1">
              <label className="text-xs font-medium text-gray-500 block mb-1">Space Type</label>
              <select 
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
              >
                <option value="all">All Types</option>
                <option value="room">Room</option>
                <option value="bedspace">Bedspace</option>
                <option value="partition">Partition</option>
              </select>
            </div>

            <div className="flex-1">
              <label className="text-xs font-medium text-gray-500 block mb-1">Max Price (AED)</label>
              <Input 
                type="number"
                placeholder="e.g. 2000"
                className="h-9"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
              />
            </div>
            
            <div className="flex items-end grid grid-cols-1 w-full sm:w-auto">
              <Button 
                variant="outline" 
                className="h-9"
                onClick={() => {
                  setSearchQuery("")
                  setSelectedType("all")
                  setMaxPrice("")
                  setTimeout(() => fetchListings(), 0)
                }}
              >
                Clear Filters
              </Button>
            </div>
          </div>
        </div>

        {/* Action Buttons & Conditional Dialog Form */}
        <div className="flex justify-center gap-3 mb-8">
          <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
            <DialogTrigger asChild>
              <Button variant="default">Post Room</Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
              
              {/* IF NOT LOGGED IN: Show Auth Interface inside modal */}
              {!user ? (
                <div>
                  <DialogHeader>
                    <DialogTitle>{isSignUp ? "Create an Account" : "Sign In to Post"}</DialogTitle>
                    <DialogDescription>
                      You need an account to verify and manage your room listings.
                    </DialogDescription>
                  </DialogHeader>
                  <form onSubmit={handleAuth} className="space-y-4 mt-4">
                    <div>
                      <label className="text-xs font-semibold text-gray-600 block mb-1">Email</label>
                      <Input 
                        type="email" 
                        placeholder="yourname@domain.com"
                        value={authEmail}
                        onChange={(e) => setAuthEmail(e.target.value)}
                        required
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-gray-600 block mb-1">Password</label>
                      <Input 
                        type="password" 
                        placeholder="••••••••"
                        value={authPassword}
                        onChange={(e) => setAuthPassword(e.target.value)}
                        required
                      />
                    </div>
                    <Button type="submit" className="w-full" disabled={authLoading}>
                      {authLoading ? "Processing..." : isSignUp ? "Sign Up" : "Sign In"}
                    </Button>
                    <p className="text-center text-xs text-gray-500 mt-2">
                      {isSignUp ? "Already have an account?" : "Need an account?"}{" "}
                      <button 
                        type="button" 
                        className="text-blue-600 font-semibold hover:underline"
                        onClick={() => setIsSignUp(!isSignUp)}
                      >
                        {isSignUp ? "Sign In" : "Sign Up"}
                      </button>
                    </p>
                  </form>
                </div>
              ) : (
                /* IF LOGGED IN: Show regular posting form */
                <form onSubmit={handleSubmit} className="space-y-4 mt-2">
                  <DialogHeader>
                    <DialogTitle>Post a New Room / Space</DialogTitle>
                    <DialogDescription>Fill in details to list your space instantly.</DialogDescription>
                  </DialogHeader>
                  <div>
                    <label className="text-xs font-semibold text-gray-600 block mb-1">Title *</label>
                    <Input 
                      placeholder="e.g. Clean Bedspace in Marina" 
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-xs font-semibold text-gray-600 block mb-1">Price (AED/mo) *</label>
                      <Input 
                        type="number" 
                        placeholder="1200" 
                        value={price}
                        onChange={(e) => setPrice(e.target.value)}
                        required
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-gray-600 block mb-1">Type *</label>
                      <select 
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        value={type}
                        onChange={(e) => setType(e.target.value)}
                      >
                        <option value="room">Room</option>
                        <option value="bedspace">Bedspace</option>
                        <option value="partition">Partition</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-600 block mb-1">Location *</label>
                    <Input 
                      placeholder="e.g. JLT Cluster T" 
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-600 block mb-1">Room Photo</label>
                    <Input 
                      type="file" 
                      accept="image/*"
                      onChange={(e) => {
                        if(e.target.files && e.target.files[0]) {
                          setImageFile(e.target.files[0])
                        }
                      }}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-600 block mb-1">Description</label>
                    <textarea 
                      className="flex min-h-[60px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      placeholder="Amenities, bills included, etc."
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                    />
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <DialogClose asChild>
                      <Button type="button" variant="outline">Cancel</Button>
                    </DialogClose>
                    <Button type="submit" disabled={uploadingImage}>
                      {uploadingImage ? "Uploading Photo..." : "Submit Listing"}
                    </Button>
                  </div>
                </form>
              )}
            </DialogContent>
          </Dialog>
          <Button variant="secondary">Browse Listings</Button>
        </div>

        {/* Dynamic Listings Section */}
        <h3 className="font-semibold text-lg mb-3">Latest Listings</h3>
        
        {loading ? (
          <p className="text-center text-gray-500">Loading listings...</p>
        ) : listings.length === 0 ? (
          <p className="text-center text-gray-500">No listings found.</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {listings.map((listing) => (
              <Card key={listing.id} className="overflow-hidden flex flex-col justify-between">
                <div>
                  {listing.image_url ? (
                    <img 
                      src={listing.image_url} 
                      alt={listing.title} 
                      className="w-full h-48 object-cover border-b"
                    />
                  ) : (
                    <div className="w-full h-48 bg-gray-200 flex items-center justify-center border-b text-gray-400 text-sm">
                      No Image Provided
                    </div>
                  )}
                  <CardContent className="p-4">
                    <div className="flex justify-between items-start">
                      <h2 className="font-semibold text-lg line-clamp-1">{listing.title}</h2>
                      <span className="text-xs bg-blue-100 text-blue-800 font-medium px-2.5 py-0.5 rounded capitalize">
                        {listing.type}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-green-600 mt-1">AED {listing.price}/month</p>
                    <p className="text-xs text-gray-400 mt-1">📍 {listing.location}</p>
                    <p className="text-sm mt-3 text-gray-600 line-clamp-2">{listing.description}</p>
                  </CardContent>
                </div>
              </Card>
            ))}
          </div>
        )}

      </div>
    </main>
  )
}