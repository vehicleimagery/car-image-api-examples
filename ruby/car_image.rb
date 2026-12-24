# Prints the link to an image of one car. Needs Ruby 2.6 or newer, no gems.
# Usage: ruby car_image.rb Volkswagen Golf 2024 [view] [color]

require "erb"
require "json"
require "net/http"

BASE_URL = ENV.fetch("VI_BASE_URL", "https://api.vehicleimagery.com")

def get(*segments, **query)
  uri = URI("#{BASE_URL}/api/#{segments.map { |s| ERB::Util.url_encode(s.to_s) }.join("/")}")
  uri.query = URI.encode_www_form(query) unless query.empty?
  request = Net::HTTP::Get.new(uri, "x-api-key" => ENV.fetch("VI_API_KEY", ""))
  response = Net::HTTP.start(uri.host, uri.port, use_ssl: uri.scheme == "https") { |http| http.request(request) }
  body = JSON.parse(response.body)
  unless response.is_a?(Net::HTTPSuccess)
    # A 404 names the part that does not exist and what you can use instead.
    options = body.fetch("alternatives", {}).values.flatten.first(10)
    abort "#{body["error"]} #{options.join(", ")}"
  end
  body.is_a?(Array) ? body.first : body
end

def car_image(brand, model, year, view = "front_left", color = nil)
  # 1. The body variants of this year, for example "Hatchback".
  #    The answer can carry another year: cars are listed under the first year of a generation.
  car = get(brand, model, year)
  year = car["year"]
  variant = car["variants"].first

  # 2. The trims of that variant, for example "Life"
  trim = get(brand, model, year, variant)["trims"].first

  # 3. The image
  options = { format: "webp", width: 1200, shadow: true }
  options[:color] = color if color
  get(brand, model, year, variant, trim, view, **options)
end

image = car_image(*ARGV)
warn "#{image.values_at("brand", "model", "year", "variant", "trim").join(" ")}, #{image["view"]}, #{image["settings"]["color"]}"
image.fetch("errornotes", []).each { |note| warn "note: #{note}" }
puts image["image_url"]
