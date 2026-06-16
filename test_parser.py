import requests
import xml.etree.ElementTree as ET
from bs4 import BeautifulSoup
import uuid

def fetch_and_parse_release_notes():
    url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
    response = requests.get(url, timeout=10)
    response.raise_for_status()
    
    xml_content = response.content
    root = ET.fromstring(xml_content)
    
    # Namespaces
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    entries = []
    
    for entry_el in root.findall('atom:entry', ns):
        title_el = entry_el.find('atom:title', ns)
        date_str = title_el.text if title_el is not None else ""
        
        id_el = entry_el.find('atom:id', ns)
        entry_id = id_el.text if id_el is not None else ""
        
        updated_el = entry_el.find('atom:updated', ns)
        updated_str = updated_el.text if updated_el is not None else ""
        
        link_href = ""
        for link_el in entry_el.findall('atom:link', ns):
            rel = link_el.attrib.get('rel')
            if rel == 'alternate' or not rel:
                link_href = link_el.attrib.get('href', '')
                break
        
        content_el = entry_el.find('atom:content', ns)
        content_html = content_el.text if content_el is not None else ""
        
        if not content_html:
            continue
            
        soup = BeautifulSoup(content_html, 'html.parser')
        
        items = []
        current_type = None
        current_description_html = []
        
        for child in soup.children:
            if child.name == 'h3':
                if current_type:
                    desc_html = "".join(str(c) for c in current_description_html).strip()
                    items.append({
                        'id': str(uuid.uuid4()),
                        'type': current_type,
                        'content': desc_html,
                        'text': BeautifulSoup(desc_html, 'html.parser').get_text(separator=' ').strip()
                    })
                current_type = child.get_text().strip()
                current_description_html = []
            elif current_type:
                current_description_html.append(child)
                
        if current_type:
            desc_html = "".join(str(c) for c in current_description_html).strip()
            items.append({
                'id': str(uuid.uuid4()),
                'type': current_type,
                'content': desc_html,
                'text': BeautifulSoup(desc_html, 'html.parser').get_text(separator=' ').strip()
            })
            
        if not items and soup.get_text().strip():
            items.append({
                'id': str(uuid.uuid4()),
                'type': 'Update',
                'content': content_html,
                'text': soup.get_text(separator=' ').strip()
            })
            
        entries.append({
            'date': date_str,
            'updated': updated_str,
            'entry_id': entry_id,
            'link': link_href,
            'items': items
        })
        
    return entries

if __name__ == "__main__":
    notes = fetch_and_parse_release_notes()
    print(f"Fetched {len(notes)} release dates.")
    if notes:
        print("First entry sample:")
        print(f"Date: {notes[0]['date']}")
        print(f"Link: {notes[0]['link']}")
        print(f"Items count: {len(notes[0]['items'])}")
        for item in notes[0]['items']:
            print(f"  - [{item['type']}] {item['text'][:100]}...")
