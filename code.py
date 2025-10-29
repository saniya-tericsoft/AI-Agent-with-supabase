import os
import json
 
def create_files_from_json(data, base_path=""):
    for key, value in data.items():
        current_path = os.path.join(base_path, key)
 
        if isinstance(value, dict):
            # If this dict contains 'code', it's a file
            if "code" in value:
                # Only skip if active is explicitly set to False
                # Default to True (create file) if active field is missing
                if "active" in value and not value["active"]:
                    continue
 
                dir_name = os.path.dirname(current_path)
                if dir_name:
                    os.makedirs(dir_name, exist_ok=True)
 
                with open(current_path, "w", encoding="utf-8") as f:
                    f.write(value.get("code", ""))
 
                print(f"Created file: {current_path}")
            else:
                # Otherwise, it's a folder — go deeper
                os.makedirs(current_path, exist_ok=True)
                create_files_from_json(value, current_path)
        else:
            # Non-dict values (invalid structure)
            print(f"Skipping non-dict entry: {key}")
 
# Main
input_file = './code_comp.json'
with open(input_file, 'r', encoding='utf-8') as f:
    data = json.load(f)
 
create_files_from_json(data)