"""
Safe snippet for basic pandas cleaning. Copy and adapt for your dataset.
Run: python pandas_clean.py  (ensure pandas is installed)
"""
import sys

import pandas as pd

# Load (adjust path and kwargs as needed)
try:
	df = pd.read_csv("data.csv")  # or read_json, read_excel
except (OSError, UnicodeError, pd.errors.EmptyDataError, pd.errors.ParserError):
	print(
		"Could not read data.csv. Check that the file exists, is readable, and contains valid CSV data.",
		file=sys.stderr,
	)
	raise SystemExit(1) from None
print("df_shape", df.shape)

# Drop fully null columns
df = df.dropna(axis=1, how="all")
print("df_shape_after_drop_all_null_cols", df.shape)

# Fill or drop nulls in key columns (customise columns)
# df = df.dropna(subset=["required_col"])
# df["optional_col"] = df["optional_col"].fillna(0)

# Normalise column names (optional)
df.columns = df.columns.str.strip().str.lower().str.replace(" ", "_")

# Deduplicate (optional)
before = len(df)
df = df.drop_duplicates()
print("rows_dropped_duplicates", before - len(df))

# Sample output
print("Data cleaned successfully; sample rows and column names are not printed.")
