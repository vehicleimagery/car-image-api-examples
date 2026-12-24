// Prints the link to an image of one car. Needs Go 1.21 or newer, no modules.
// Usage: go run . Volkswagen Golf 2024 [view] [color]
package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"
)

type car struct {
	Brand    string   `json:"brand"`
	Model    string   `json:"model"`
	Year     int      `json:"year"`
	Variant  string   `json:"variant"`
	Trim     string   `json:"trim"`
	View     string   `json:"view"`
	Variants []string `json:"variants"`
	Trims    []string `json:"trims"`
	ImageURL string   `json:"image_url"`
	Settings struct {
		Color string `json:"color"`
	} `json:"settings"`
	ErrorNotes []string `json:"errornotes"`
}

type apiError struct {
	Message      string           `json:"error"`
	Alternatives map[string][]any `json:"alternatives"`
}

var client = &http.Client{Timeout: 30 * time.Second}

func get(query url.Values, segments ...string) (car, error) {
	base := os.Getenv("VI_BASE_URL")
	if base == "" {
		base = "https://api.vehicleimagery.com"
	}
	for i, segment := range segments {
		segments[i] = url.PathEscape(segment)
	}
	address := base + "/api/" + strings.Join(segments, "/")
	if len(query) > 0 {
		address += "?" + query.Encode()
	}

	request, err := http.NewRequest(http.MethodGet, address, nil)
	if err != nil {
		return car{}, err
	}
	request.Header.Set("x-api-key", os.Getenv("VI_API_KEY"))
	response, err := client.Do(request)
	if err != nil {
		return car{}, err
	}
	defer response.Body.Close()

	var body bytes.Buffer
	if _, err := body.ReadFrom(response.Body); err != nil {
		return car{}, err
	}
	if response.StatusCode != http.StatusOK {
		// A 404 names the part that does not exist and what you can use instead.
		var problem apiError
		if err := json.Unmarshal(body.Bytes(), &problem); err != nil {
			return car{}, fmt.Errorf("unexpected answer: %s", response.Status)
		}
		var options []string
		for _, names := range problem.Alternatives {
			for _, name := range names {
				options = append(options, fmt.Sprint(name))
			}
		}
		return car{}, errors.New(problem.Message + " " + strings.Join(options[:min(10, len(options))], ", "))
	}

	// The API wraps every car in a list with one entry.
	var cars []car
	if err := json.Unmarshal(body.Bytes(), &cars); err != nil {
		return car{}, err
	}
	if len(cars) == 0 {
		return car{}, errors.New("the answer is empty")
	}
	return cars[0], nil
}

func carImage(brand, model, year, view, color string) (car, error) {
	// 1. The body variants of this year, for example "Hatchback".
	//    The answer can carry another year: cars are listed under the first year of a generation.
	found, err := get(nil, brand, model, year)
	if err != nil {
		return car{}, err
	}
	year = strconv.Itoa(found.Year)
	variant := found.Variants[0]

	// 2. The trims of that variant, for example "Life"
	found, err = get(nil, brand, model, year, variant)
	if err != nil {
		return car{}, err
	}
	trim := found.Trims[0]

	// 3. The image
	query := url.Values{"format": {"webp"}, "width": {"1200"}, "shadow": {"true"}}
	if color != "" {
		query.Set("color", color)
	}
	return get(query, brand, model, year, variant, trim, view)
}

func main() {
	args := append(os.Args[1:], "", "")
	if len(args) < 5 {
		fmt.Fprintln(os.Stderr, "usage: go run . BRAND MODEL YEAR [VIEW] [COLOR]")
		os.Exit(2)
	}
	view := args[3]
	if view == "" {
		view = "front_left"
	}
	image, err := carImage(args[0], args[1], args[2], view, args[4])
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	fmt.Fprintf(os.Stderr, "%s %s %d %s %s, %s, %s\n",
		image.Brand, image.Model, image.Year, image.Variant, image.Trim, image.View, image.Settings.Color)
	for _, note := range image.ErrorNotes {
		fmt.Fprintln(os.Stderr, "note:", note)
	}
	fmt.Println(image.ImageURL)
}
