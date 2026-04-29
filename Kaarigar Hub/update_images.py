import os
import re
import random

directory = r"c:\Users\Saakshi18\OneDrive\Desktop\Saakshi\College\SY sem4\EDL\Kaarigar Hub\Kaarigar Hub"

valid_images = [
    "Banarasi Silk Saree",
    "Bidriware Box",
    "Blue Pottery Vase",
    "Channapatna Wooden Toy",
    "Dokra Brass Figurine",
    "Kantha Stitch Kurta",
    "Leather Mojari Shoes",
    "Madhubani Painting",
    "Pashmina Shawl",
    "Phulkari Dupatta",
    "Terracotta Jewellery Set",
    "Warli Art Canvas"
]

def replace_unsplash_in_line(line, context_product=None):
    # Find all unsplash urls
    urls = re.findall(r'https://images\.unsplash\.com/[^\s"\']+', line)
    for url in urls:
        # Try to infer product from line (e.g. alt text)
        chosen_img = "Banarasi Silk Saree"
        for img in valid_images:
            if img in line or (context_product and context_product == img):
                chosen_img = img
                break
        
        # If it's a thumbnail swapImage function call, we need to replace the URL there too
        line = line.replace(url, f'images/{chosen_img}.png')
    return line


for filename in os.listdir(directory):
    if not filename.endswith(".html"):
        continue
    filepath = os.path.join(directory, filename)
    with open(filepath, "r", encoding="utf-8") as f:
        content = f.read()

    original_content = content
    lines = content.split("\n")
    new_lines = []
    
    current_product = None
    
    for line in lines:
        if 'data-name="' in line:
            match = re.search(r'data-name="([^"]+)"', line)
            if match:
                current_product = match.group(1)
        
        if '<h3 class="product-name">' in line:
            match = re.search(r'<h3 class="product-name">([^<]+)</h3>', line)
            if match:
                current_product = match.group(1).strip()
        
        if 'alt="Banarasi Silk Saree Main"' in line:
            current_product = "Banarasi Silk Saree"

        if 'https://images.unsplash.com/' in line:
            line = replace_unsplash_in_line(line, current_product)
            
        new_lines.append(line)
        
    content = "\n".join(new_lines)
    
    if content != original_content:
        with open(filepath, "w", encoding="utf-8") as f:
            f.write(content)
        print(f"Updated Unsplash links in {filename}")
