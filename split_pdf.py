#!/usr/bin/env python3
"""PDF를 여러 개의 이미지로 변환"""

import argparse
import os
from pathlib import Path
from pdf2image import convert_from_path
from pdf2image.exceptions import PDFPageCountError


class IncorrectPDFPasswordError(Exception):
    """암호화된 PDF에 잘못된 비밀번호가 제공되었을 때 발생"""


def split_pdf(
    input_pdf,
    output_dir=None,
    dpi=200,
    fmt="png",
    first_page=None,
    last_page=None,
    poppler_path=None,
    userpw=None,
    ownerpw=None,
):
    """PDF 파일을 이미지 파일로 변환"""
    
    if not os.path.exists(input_pdf):
        raise FileNotFoundError(f"PDF 파일을 찾을 수 없습니다: {input_pdf}")
    
    pdf_name = Path(input_pdf).stem
    
    # PDF 파일명으로 폴더 생성
    if output_dir is None:
        output_dir = os.path.dirname(input_pdf) or "."
    
    output_dir = os.path.join(output_dir, pdf_name)
    os.makedirs(output_dir, exist_ok=True)
    
    print(f"변환 중: {input_pdf}")
    
    kwargs = {"dpi": dpi, "fmt": fmt}
    if first_page is not None or last_page is not None:
        kwargs["first_page"] = first_page
        kwargs["last_page"] = last_page
    if poppler_path:
        kwargs["poppler_path"] = poppler_path
    if userpw:
        kwargs["userpw"] = userpw
    if ownerpw:
        kwargs["ownerpw"] = ownerpw
    
    try:
        images = convert_from_path(input_pdf, **kwargs)
    except PDFPageCountError as exc:
        error_message = str(exc)
        if "Incorrect password" in error_message:
            raise IncorrectPDFPasswordError("PDF 비밀번호가 올바르지 않습니다.") from exc
        raise

    print(f"총 페이지: {len(images)}")
    
    for idx, image in enumerate(images, 1):
        output_file = os.path.join(output_dir, f"{pdf_name}_page_{idx}.{fmt}")
        image.save(output_file, fmt.upper())
        print(f"저장됨: {output_file}")
    
    print(f"완료! {len(images)}개 이미지가 생성되었습니다.")


def main():
    parser = argparse.ArgumentParser(description="PDF를 이미지로 변환")
    parser.add_argument("input_pdf", nargs="?", help="입력 PDF 파일 경로")
    parser.add_argument("-o", "--output", dest="output_dir", help="출력 폴더")
    parser.add_argument("-d", "--dpi", type=int, default=200, help="해상도 (기본값: 200)")
    parser.add_argument(
        "-f",
        "--format",
        dest="fmt",
        default="png",
        choices=["png", "jpg", "ppm"],
        help="이미지 형식 (png, jpg, ppm)",
    )
    parser.add_argument("--first-page", type=int, help="시작 페이지 (1부터 시작)")
    parser.add_argument("--last-page", type=int, help="끝 페이지")
    parser.add_argument("-p", "--poppler-path", help="poppler 설치 경로")
    parser.add_argument("--password", dest="userpw", help="PDF 사용자 비밀번호")
    parser.add_argument("--owner-password", dest="ownerpw", help="PDF 소유자 비밀번호")
    args = parser.parse_args()

    print("=" * 40)
    print("PDF를 이미지로 변환")
    print("=" * 40)

    input_pdf = args.input_pdf
    if not input_pdf:
        while True:
            input_pdf = input("\nPDF 파일 경로를 입력하세요: ").strip().strip("'\"")
            if os.path.exists(input_pdf):
                break
            print(f"❌ 파일을 찾을 수 없습니다: {input_pdf}")
            print("다시 입력해주세요.\n")

    print("\n변환을 시작합니다...\n")

    password = args.userpw
    while True:
        try:
            split_pdf(
                input_pdf=input_pdf,
                output_dir=args.output_dir,
                dpi=args.dpi,
                fmt=args.fmt,
                first_page=args.first_page,
                last_page=args.last_page,
                poppler_path=args.poppler_path,
                userpw=password,
                ownerpw=args.ownerpw,
            )
            break
        except IncorrectPDFPasswordError:
            password = input("🔒 PDF 비밀번호를 입력하세요: ").strip()
            if not password:
                print("❌ 비밀번호가 입력되지 않아 변환을 중단했습니다.")
                break


if __name__ == "__main__":
    main()
